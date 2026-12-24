import {createRequire} from 'node:module';import fs from 'node:fs';const {chromium}=createRequire(import.meta.url)('playwright');
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();p.on('console',m=>console.log(m.text().slice(0,200)));p.on('pageerror',e=>console.log('E',e.message));
await p.goto('http://localhost:4600/cards.html');await p.waitForFunction('window.ready');fs.mkdirSync('cards',{recursive:true});
const save=(n,u)=>fs.writeFileSync('cards/'+n+'.png',Buffer.from(u.split(',')[1],'base64'));

save('g1',await p.evaluate(()=>grass(2048,1024,1.0,.32,7,17,'mid|large|small')));save('g2',await p.evaluate(()=>grass(2048,1024,1.0,.42,99,16,'tall|mid|large')));

const cs=[[-.75,3.3,1.3],[-.6,3.7,1.1],[0.1,4.0,.6],[1.0,2.7,.6],[.9,3.1,1.2],[-.3,3.6,1.9],[.2,3.4,2.1]];
for(const [i,sd] of [11,523,7771,90001].entries())save('t'+i,await p.evaluate(([cs,sd,i])=>bough('tree_small_02',cs,.62,1024,sd,i%2?9:12),[cs,sd,i]));
console.log(JSON.stringify(await p.evaluate(()=>bounds('jacaranda_tree'))));
save('tree',await p.evaluate(()=>whole('tree_small_02',1100)));save('jac',await p.evaluate(()=>whole('jacaranda_tree',2000)));
await b.close();
