import {test,expect} from "bun:test";
import {pageRanges,passageContains,sessionRanges} from "./reader-rules";
import type {RecitePage,ReciteWord} from "@/lib/recite/model";

test("split ayah membership uses absolute word positions, not its starting page",()=>{
  const page={page:50,verses:[{chapter:2,number:286,words:[{key:"2:286:40",position:40,end:false,page:50}]},{chapter:3,number:1,words:[{key:"3:1:1",position:1,end:false,page:50}]}]} as RecitePage;
  expect(passageContains(page,{sura:2,aya:286,word:40})).toBe(true);
  expect(passageContains(page,{sura:2,aya:286,word:1})).toBe(false);
  expect(pageRanges(page)).toEqual([{sura:2,first:286,last:286},{sura:3,first:1,last:1}]);
});
test("starting on a page whose surah began at the foot of the page before listens from ayah 1 (Ash-Sharh on 597)", () => {
  const page = { verses: [3, 4, 5, 6, 7, 8].map((n) => ({ chapter: 94, number: n, words: [] })).concat([1, 2].map((n) => ({ chapter: 95, number: n, words: [] }))) } as any;
  expect(sessionRanges(page)).toEqual([{ sura: 94, first: 1, last: 2 }, { sura: 94, first: 3, last: 8 }, { sura: 95, first: 1, last: 2 }]);
  const full = { verses: [1, 2].map((n) => ({ chapter: 112, number: n, words: [] })) } as any;
  expect(sessionRanges(full)).toEqual(pageRanges(full));
});
