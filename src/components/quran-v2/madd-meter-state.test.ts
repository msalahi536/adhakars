import {expect,test} from "bun:test";
import {maddMeterState} from "./madd-meter-state";

test("no engine hold means no meter",()=>{
  expect(maddMeterState(null)).toBeNull();
});
test("fill and counts cap at the engine's target",()=>{
  expect(maddMeterState({need:4,counts:5,fill:1.25,done:false})).toEqual({fill:1,counts:4,need:4,kind:"madd",nasal:false,success:true,short:false,text:"Hold · 4/4 counts"});
});
test("a six-count hold keeps the engine's fractional progress",()=>{
  expect(maddMeterState({need:6,counts:3,fill:0.5,done:false})).toEqual({fill:0.5,counts:3,need:6,kind:"madd",nasal:false,success:false,short:false,text:"Hold · 3/6 counts"});
});
test("only an ended hold below 80 percent gets the short notice",()=>{
  expect(maddMeterState({need:6,counts:4,fill:0.79,done:true})?.short).toBe(true);
  expect(maddMeterState({need:6,counts:4,fill:0.79,done:false})?.short).toBe(false);
  expect(maddMeterState({need:6,counts:4.8,fill:0.8,done:true})?.short).toBe(false);
});
test("an unstated kind is a madd hold and keeps its own wording",()=>{
  expect(maddMeterState({need:6,counts:3,fill:0.5,done:false})?.kind).toBe("madd");
  expect(maddMeterState({need:6,counts:3,fill:0.5,done:false})?.text).toBe("Hold · 3/6 counts");
  expect(maddMeterState({need:6,counts:4,fill:0.79,done:true})?.text).toBe("Too short, hold it to 6");
});
test("a ghunnah hold says to hum two counts and is not a madd",()=>{
  const hold = maddMeterState({need:2,kind:"ghunnah",counts:1,fill:0.5,done:false});
  expect(hold?.text).toBe("Ghunnah · hold 2 counts");
  expect(hold?.nasal).toBe(true);
});
test("a short ghunnah hold asks for the hum again",()=>{
  expect(maddMeterState({need:2,kind:"ghunnah",counts:1,fill:0.5,done:true})?.text).toBe("Ghunnah too short, hum it for 2 counts");
});
test("a hidden nūn hold uses its own name",()=>{
  expect(maddMeterState({need:2,kind:"ikhfa",counts:1,fill:0.5,done:false})?.text).toBe("Hidden nūn · hold 2 counts");
  expect(maddMeterState({need:2,kind:"ikhfa",counts:1,fill:0.5,done:true})?.text).toBe("Hidden nūn too short, hum it for 2 counts");
});
