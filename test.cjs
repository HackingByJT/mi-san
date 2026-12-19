const assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const src=require('fs').readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
new Function(src);
eval(src.slice(src.indexOf('function shuffle'),src.indexOf('function plan'))+`
for(let i=0;i<1000;i++){
 const names=Array.from({length:2+i%99},(_,k)=>'Persona '+k);
 const pairs=match(names);
 assert.deepEqual(new Set(pairs.map(p=>p[0])),new Set(names.map((_,j)=>j+1)));
 assert.deepEqual(new Set(pairs.map(p=>p[1])),new Set(names));
}
assert.equal(dateAt('2028-01-31',30,1),dateAt('2028-02-29',7,0));
assert.equal(dateAt('2028-01-31',30,2),dateAt('2028-03-31',7,0));
`);
