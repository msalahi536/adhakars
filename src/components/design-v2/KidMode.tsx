/* Kid mode: setup (Settings), the lock pill shown while it is on, and the PIN pad to leave it. */
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { exitKidMode, KID_EVENT, KID_HOMES, readKidMode, startKidMode, validPin, type KidHome, type KidMode } from "@/lib/kid-mode";
import { triggerHaptic } from "@/lib/theme";
import "./kid-mode.css";

export function useKidMode(): KidMode | null {
  const [mode, setMode] = useState<KidMode | null>(null);
  useEffect(() => {
    const read = () => setMode(readKidMode());
    read();
    window.addEventListener(KID_EVENT, read);
    window.addEventListener("storage", read);
    return () => { window.removeEventListener(KID_EVENT, read); window.removeEventListener("storage", read); };
  }, []);
  return mode;
}

function PinPad({ value, set }: { value: string; set: (v: string) => void }) {
  return <div className="km-pad">
    <div className="km-dots" aria-label={`${value.length} of 4 digits`}>{[0, 1, 2, 3].map(i => <i key={i} className={i < value.length ? "is-on" : ""}/>)}</div>
    <div className="km-keys">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) => k === "" ? <span key={i}/> :
        <button type="button" key={i} aria-label={k === "⌫" ? "Delete" : k} onClick={() => { void triggerHaptic("light"); set(k === "⌫" ? value.slice(0, -1) : (value + k).slice(0, 4)); }}>{k}</button>)}
    </div>
  </div>;
}

/** Floating lock while kid mode is on; tapping it asks for the PIN. */
export function KidModeLock() {
  const [open, setOpen] = useState(false), [pin, setPin] = useState(""), [wrong, setWrong] = useState(false);
  useEffect(() => {
    if (pin.length !== 4) return;
    void exitKidMode(pin).then(ok => { if (ok) { setOpen(false); setPin(""); } else { setWrong(true); setPin(""); void triggerHaptic("heavy"); } });
  }, [pin]);
  return <>
    <button type="button" className="km-pill" onClick={() => { setOpen(true); setWrong(false); }} aria-label="Kid mode is on. Enter the PIN to leave."><Lock size={13}/>Kid mode</button>
    {open && <div className="km-backdrop" role="dialog" aria-modal="true" aria-label="Leave kid mode" onClick={() => setOpen(false)}>
      <div className="km-card" onClick={e => e.stopPropagation()}>
        <h2>Leave kid mode</h2>
        <p>{wrong ? "That PIN didn't match. Try again." : "Enter the parent PIN."}</p>
        <PinPad value={pin} set={setPin}/>
        <button type="button" className="km-cancel" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>}
  </>;
}

/** Settings sheet body: choose where the child stays, set a PIN twice, start. */
export function KidModeSetup({ done }: { done: () => void }) {
  const [home, setHome] = useState<KidHome>("/app/quran");
  const [step, setStep] = useState<"home" | "pin" | "confirm">("home");
  const [first, setFirst] = useState(""), [second, setSecond] = useState(""), [msg, setMsg] = useState("");
  useEffect(() => { if (first.length === 4 && step === "pin") setStep("confirm"); }, [first, step]);
  useEffect(() => {
    if (second.length !== 4) return;
    if (second !== first || !validPin(second)) { setMsg("The PINs didn't match. Set it again."); setFirst(""); setSecond(""); setStep("pin"); return; }
    void startKidMode(second, home).then(() => { void triggerHaptic("light"); done(); window.location.assign(home); });
  }, [second, first, home, done]);
  if (step === "home") return <div className="km-setup">
    <p className="km-lead">Lock the app to one place so a child can recite without wandering off. Leaving needs your PIN.</p>
    <div className="km-homes" role="radiogroup" aria-label="Where the child stays">
      {KID_HOMES.map(h => <button type="button" role="radio" aria-checked={home === h.to} key={h.to} className={home === h.to ? "is-on" : ""} onClick={() => setHome(h.to)}>{h.label}</button>)}
    </div>
    <p className="km-tip">On iPhone, Guided Access (Settings, Accessibility) also keeps them inside the app.</p>
    <button type="button" className="km-next" onClick={() => setStep("pin")}>Set a PIN</button>
  </div>;
  return <div className="km-setup">
    <p className="km-lead">{msg || (step === "pin" ? "Choose a 4-digit PIN." : "Enter the PIN again.")}</p>
    <PinPad value={step === "pin" ? first : second} set={step === "pin" ? setFirst : setSecond}/>
  </div>;
}
