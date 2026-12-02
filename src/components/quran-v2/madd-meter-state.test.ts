import {expect,test} from "bun:test";
import {maddMeterState} from "./madd-meter-state";

test("no engine hold means no meter",()=>{
  expect(maddMeterState(null)).toBeNull();
});
test("fill and counts cap at the engine's target",()=>{
  expect(maddMeterState({need:4,counts:5,fill:1.25,done:false})).toEqual({fill:1,counts:4,need:4,success:true,short:false});
});
test("a six-count hold keeps the engine's fractional progress",()=>{
  expect(maddMeterState({need:6,counts:3,fill:0.5,done:false})).toEqual({fill:0.5,counts:3,need:6,success:false,short:false});
});
test("only an ended hold below 80 percent gets the short notice",()=>{
  expect(maddMeterState({need:6,counts:4,fill:0.79,done:true})?.short).toBe(true);
  expect(maddMeterState({need:6,counts:4,fill:0.79,done:false})?.short).toBe(false);
  expect(maddMeterState({need:6,counts:4.8,fill:0.8,done:true})?.short).toBe(false);
});