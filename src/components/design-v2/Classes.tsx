/* Classes in Settings: join a teacher's class with a code, or teach one and see each student's progress
   summary (pages memorized, mistakes and where they slip). Works through the account backup. */
import { useEffect, useState } from "react";
import { Copy, LogOut, Plus, Users } from "lucide-react";
import { CLASSES_EVENT, createClass, deleteClass, joinClass, joinedClasses, leaveClass, normalizeCode, taughtClasses, validCode, type StudentSummary, type TaughtClass } from "@/lib/classes";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import "./classes.css";

function useClasses() {
  const [v, setV] = useState({ joined: joinedClasses(), taught: taughtClasses() });
  useEffect(() => { const r = () => setV({ joined: joinedClasses(), taught: taughtClasses() }); window.addEventListener(CLASSES_EVENT, r); return () => window.removeEventListener(CLASSES_EVENT, r); }, []);
  return v;
}
const backupNow = () => void import("@/lib/backup").then(m => m.syncBackup());
const ago = (t: number) => { const d = Math.floor((Date.now() - t) / 86400000); return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };

export function ClassesPanel({ signedIn }: { signedIn: boolean }) {
  const { joined, taught } = useClasses();
  const [code, setCode] = useState(""), [student, setStudent] = useState(""), [className, setClassName] = useState("");
  const [open, setOpen] = useState<TaughtClass | null>(null);
  if (open) return <Roster cls={open} back={() => setOpen(null)}/>;
  const join = () => {
    const c = normalizeCode(code);
    if (!validCode(c)) { toast("That code doesn't look right. It has 6 letters and numbers."); return; }
    joinClass({ code: c, name: "Class " + c, studentName: student.trim().slice(0, 40) || "Student", joinedAt: Date.now() });
    setCode(""); backupNow(); toast("Joined. Your teacher will see your progress summary.");
  };
  const create = () => { const c = createClass(className); setClassName(""); backupNow(); void navigator.clipboard?.writeText(c.code).catch(() => undefined); toast(`Class created. Code ${c.code} copied.`); };
  return <div className="cl-panel">
    {!signedIn && <p className="cl-note">Sign in first (Profile) so progress can be shared through your account.</p>}
    <section>
      <h3>Join a class</h3>
      <p className="cl-help">Your teacher sees a summary only: pages memorized, mistakes and where you slip, Arabic lessons and dhikr total. Never your recordings, notes or period data. Leave any time.</p>
      <div className="cl-form">
        <input value={code} onChange={e => setCode(normalizeCode(e.target.value))} placeholder="Class code" aria-label="Class code" autoCapitalize="characters"/>
        <input value={student} onChange={e => setStudent(e.target.value)} placeholder="Your name for the teacher" aria-label="Your name for the teacher"/>
        <button type="button" disabled={!signedIn || code.length !== 6} onClick={join}>Join</button>
      </div>
      {joined.map(c => <div className="cl-row" key={c.code}><Users size={16}/><span><strong>{c.code}</strong><small>as {c.studentName}</small></span><button type="button" aria-label={`Leave class ${c.code}`} onClick={() => { leaveClass(c.code); backupNow(); }}><LogOut size={15}/>Leave</button></div>)}
    </section>
    <section>
      <h3>Teach a class</h3>
      <p className="cl-help">For a teacher, halaqah or parent. Share the code with your students; they join from Settings.</p>
      <div className="cl-form">
        <input value={className} onChange={e => setClassName(e.target.value)} placeholder="Class name, e.g. Saturday hifz" aria-label="Class name"/>
        <button type="button" disabled={!signedIn} onClick={create}><Plus size={15}/>Create</button>
      </div>
      {taught.map(c => <div className="cl-row is-taught" key={c.code}>
        <button type="button" className="cl-open" onClick={() => setOpen(c)}><Users size={16}/><span><strong>{c.name}</strong><small>Code {c.code}</small></span></button>
        <button type="button" aria-label={`Copy code ${c.code}`} onClick={() => { void navigator.clipboard?.writeText(c.code); toast("Code copied"); }}><Copy size={15}/></button>
      </div>)}
    </section>
  </div>;
}

function Roster({ cls, back }: { cls: TaughtClass; back: () => void }) {
  const [rows, setRows] = useState<StudentSummary[] | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        await import("@/lib/backup").then(m => m.syncBackup());
        const { classRoster } = await import("@/lib/backup.functions");
        const r = await classRoster({ data: { code: cls.code } });
        if (live) setRows(r);
      } catch (e) { if (live) setError(e instanceof Error ? e.message : "Couldn't load the class."); }
    })();
    return () => { live = false; };
  }, [cls.code]);
  return <div className="cl-panel">
    <button type="button" className="cl-back" onClick={back}>← All classes</button>
    <h3>{cls.name}</h3>
    <p className="cl-help">Code <strong>{cls.code}</strong>. Students show up once they join and their app backs up.</p>
    {error ? <p className="cl-note">{error}</p> : rows === null ? <p className="cl-help">Loading…</p> : !rows.length ? <p className="cl-help">No students yet.</p> :
      <div className="cl-table" role="table" aria-label="Students">
        {rows.map(r => <div className="cl-student" role="row" key={`${r.name}-${r.joinedAt}`}>
          <div className="cl-student-head"><strong>{r.name}</strong><small>Active {ago(r.lastBackup)}</small></div>
          <div className="cl-stats">
            <span><b>{r.pagesMemorized}</b>pages memorized</span>
            <span><b>{r.mistakes}</b>words to fix</span>
            <span><b>{r.lifetimeDhikr.toLocaleString()}</b>dhikr</span>
            {r.arabicLesson !== null && <span><b>{r.arabicLesson}</b>Arabic lessons</span>}
          </div>
          {!!r.topMistakes.length && <p className="cl-slips">Slips most in {r.topMistakes.join(" · ")}</p>}
        </div>)}
      </div>}
    <button type="button" className="cl-delete" onClick={() => { if (confirm(`Delete ${cls.name}? Students stay in their own apps.`)) { deleteClass(cls.code); backupNow(); back(); } }}>Delete class</button>
  </div>;
}
export const useSignedIn = () => {
  const [signedIn, set] = useState(false);
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => set(!!data.session)); const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => set(!!s)); return () => sub.subscription.unsubscribe(); }, []);
  return signedIn;
};
