'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{limits,directQuestion,time}=require('../workspace-beta-usage');
test('verified tester quota and wallet block only their required processing',()=>{
 const usage={cohort:'tester',enabled:true,chat:{remaining:0},analysis:{remaining:1},wallet:{available:1}};
 assert.deepEqual(limits(usage),{tester:true,chatBlocked:true,analysisBlocked:false});
 assert.deepEqual(limits({...usage,chat:{remaining:3},wallet:{available:0}}),{tester:true,chatBlocked:false,analysisBlocked:true});
 assert.deepEqual(limits({...usage,enabled:false}),{tester:true,chatBlocked:true,analysisBlocked:true});
 assert.deepEqual(limits({...usage,cohort:undefined}),{tester:false,chatBlocked:false,analysisBlocked:false});
 assert.equal(directQuestion('Which task should I work on next?'),true);assert.equal(directQuestion('Write a report now'),false);
 assert.equal(time(undefined),'Not scheduled');
});
