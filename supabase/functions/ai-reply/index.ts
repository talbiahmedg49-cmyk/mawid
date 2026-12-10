// AI auto-reply for the clinic chat.
// The app calls this function after a patient sends a message. If the doctor has
// AI auto-reply switched on, Claude answers in the patient's language and can
// look up free times and book an appointment (status "pending" until the doctor confirms).
//
// Secrets it needs (set with `supabase secrets set ...`): ANTHROPIC_API_KEY.
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import Anthropic from "npm:@anthropic-ai/sdk@1.18.0";
import { betaTool } from "npm:@anthropic-ai/sdk@1.18.0/helpers/beta/json-schema";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Doctor = {
  id: string; display_name: string; specialty: string; clinic: string; address: string;
  timezone: string; start_time: string; end_time: string; slot_minutes: number;
  work_days: number[]; ai_auto_reply: boolean; ai_notes: string;
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Today's date and the current minute in the clinic's own time zone.
function clinicNow(tz: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const weekday = (day: string) => { const [y, m, d] = day.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: userData } = await asUser.auth.getUser();
  const user = userData?.user;
  if (!user) return json({ error: "Not signed in" }, 401);

  let conversationId = "";
  try { conversationId = String((await req.json()).conversation_id ?? ""); } catch { /* bad body */ }
  if (!conversationId) return json({ error: "conversation_id is required" }, 400);

  const { data: convo } = await admin.from("conversations").select("*").eq("id", conversationId).single();
  if (!convo || convo.patient_id !== user.id) return json({ error: "Conversation not found" }, 404);

  const { data: doctor } = await admin.from("doctors").select("*").eq("id", convo.doctor_id).single<Doctor>();
  if (!doctor) return json({ error: "Doctor not found" }, 404);
  if (!doctor.ai_auto_reply) return json({ skipped: "auto-reply is off" });

  const { data: history } = await admin.from("messages").select("sender, body")
    .eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(30);
  const msgs = (history ?? []).reverse();
  if (!msgs.length || msgs[msgs.length - 1].sender !== "patient") return json({ skipped: "nothing to answer" });

  const { data: profile } = await admin.from("profiles").select("full_name, phone").eq("id", user.id).single();
  const now = clinicNow(doctor.timezone);

  async function freeTimes(day: string): Promise<string[]> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < now.day) return [];
    if (!doctor!.work_days.includes(weekday(day))) return [];
    const { data: busy } = await admin.rpc("busy_times", { p_doctor: doctor!.id, p_day: day });
    const taken = new Set((busy ?? []).map((t: string) => String(t).slice(0, 5)));
    const out: string[] = [];
    for (let m = toMin(doctor!.start_time); m + doctor!.slot_minutes <= toMin(doctor!.end_time); m += doctor!.slot_minutes) {
      if (day === now.day && m <= now.minute) continue;
      if (!taken.has(toTime(m))) out.push(toTime(m));
    }
    return out;
  }

  const tools = [
    betaTool({
      name: "list_free_times",
      description: "List the doctor's free appointment start times (HH:MM) on one day.",
      inputSchema: {
        type: "object",
        properties: { day: { type: "string", description: "Date as YYYY-MM-DD" } },
        required: ["day"],
        additionalProperties: false,
      },
      run: async ({ day }) => JSON.stringify({ day, free_times: await freeTimes(day) }),
    }),
    betaTool({
      name: "book_appointment",
      description: "Book a free appointment for this patient. It starts as 'pending' until the doctor confirms. Only call it after the patient has agreed to a specific day and time.",
      inputSchema: {
        type: "object",
        properties: {
          day: { type: "string", description: "Date as YYYY-MM-DD" },
          time: { type: "string", description: "Start time as HH:MM" },
          patient_name: { type: "string", description: "Patient's full name" },
          phone: { type: "string", description: "Patient's phone number, if given" },
          reason: { type: "string", description: "Short reason for the visit, in the patient's words" },
        },
        required: ["day", "time", "patient_name"],
        additionalProperties: false,
      },
      run: async ({ day, time, patient_name, phone, reason }) => {
        const free = await freeTimes(day);
        if (!free.includes(time)) return JSON.stringify({ booked: false, error: "That time is not free.", free_times: free });
        const { error } = await admin.from("appointments").insert({
          doctor_id: doctor!.id, patient_id: user.id, patient_name: patient_name.slice(0, 120),
          patient_phone: (phone ?? profile?.phone ?? "").slice(0, 40), reason: (reason ?? "").slice(0, 300),
          day, start_time: time, status: "pending", booked_by: "ai",
        });
        if (error) return JSON.stringify({ booked: false, error: "Could not book, the time may have just been taken." });
        return JSON.stringify({ booked: true, day, time, status: "pending, the doctor will confirm" });
      },
    }),
  ];

  const system = `You are the booking assistant of ${doctor.display_name} (${doctor.specialty}) at ${doctor.clinic}.
Reply in the same language as the patient's last message (French, Arabic or English). Keep replies short, warm and in plain text, no markdown.
You can: give opening hours and practical clinic information, find free times with list_free_times, and book with book_appointment once the patient has agreed to a day and time. Bookings stay pending until the doctor confirms; say so.
Never give a diagnosis, interpret symptoms or results, or suggest treatment or medicine; for medical questions, offer an appointment.
If the patient describes possibly urgent symptoms (such as chest pain, trouble breathing, heavy bleeding, fainting, signs of stroke), tell them to call the local emergency number or go to the nearest emergency department now, before anything else.
If you do not know something, say the clinic will answer, and do not invent facts.

Clinic facts:
- Today: ${now.day} (${DAY_NAMES[weekday(now.day)]}), clinic time zone ${doctor.timezone}, current time ${toTime(now.minute)}
- Hours: ${doctor.start_time.slice(0, 5)}-${doctor.end_time.slice(0, 5)}, appointments last ${doctor.slot_minutes} minutes
- Work days: ${doctor.work_days.map((d) => DAY_NAMES[d]).join(", ")}
- Address: ${doctor.address || "not given"}
- Patient on file: ${profile?.full_name || "unknown name"}${profile?.phone ? `, phone ${profile.phone}` : ""}
- Notes from the doctor: ${doctor.ai_notes || "none"}
- Dates for the next 7 days: ${Array.from({ length: 7 }, (_, i) => { const d = addDays(now.day, i); return `${DAY_NAMES[weekday(d)]} ${d}`; }).join("; ")}`;

  // Build the conversation: patient lines are "user", clinic lines are "assistant".
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [];
  for (const m of msgs) {
    const role = m.sender === "patient" ? "user" : "assistant";
    const text = m.sender === "doctor" ? `[The doctor wrote personally]: ${m.body}` : m.body;
    const last = messages[messages.length - 1];
    if (last && last.role === role) last.content = `${last.content}\n${text}`;
    else messages.push({ role, content: text });
  }
  if (messages[0]?.role !== "user") messages.shift();

  const client = new Anthropic(); // reads ANTHROPIC_API_KEY
  let reply = "";
  try {
    const final = await client.beta.messages.toolRunner({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      max_iterations: 6,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      tools,
      messages,
    });
    if (final.stop_reason !== "refusal") {
      reply = final.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    }
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) console.error("Claude rate limit", err.message);
    else if (err instanceof Anthropic.APIError) console.error("Claude API error", err.status, err.message);
    else console.error("ai-reply failed", err);
    return json({ error: "The assistant is not available right now." }, 502);
  }

  if (!reply) return json({ skipped: "no reply" });
  const { data: saved, error } = await admin.from("messages")
    .insert({ conversation_id: conversationId, sender: "ai", body: reply.slice(0, 2000) }).select().single();
  if (error) return json({ error: "Could not save the reply." }, 500);
  return json({ message: saved });
});
