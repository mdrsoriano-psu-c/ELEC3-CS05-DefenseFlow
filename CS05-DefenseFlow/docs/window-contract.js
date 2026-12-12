export function windowContract(test,assert,validateWindow,overlap){
const good={day:'2030-01-07',start:'08:00',end:'08:30'};
test('valid 30 minute boundary',()=>assert.deepEqual(validateWindow(good,'2030-01-07'),good));
test('reject reversed time',()=>assert.throws(()=>validateWindow({...good,end:'07:00'},'2030-01-07')));
test('reject weekend',()=>assert.throws(()=>validateWindow({...good,day:'2030-01-06'},'2030-01-01')));
test('reject past',()=>assert.throws(()=>validateWindow(good,'2030-01-08')));
test('detect overlapping booking',()=>assert.equal(overlap(good,{...good,start:'08:15',end:'09:00'}),true));
test('allow adjacent booking',()=>assert.equal(overlap(good,{...good,start:'08:30',end:'09:00'}),false));}
