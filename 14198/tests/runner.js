'use strict';
const $=s=>document.querySelector(s), frame=$('iframe');
const states=['S01','S02','S03'], sizes=[1440,390];
let results=[];
const str=x=>typeof x==='string'?x:JSON.stringify(x);
async function load(width,state){
  frame.width=width;frame.height=width===390?844:900;
  await new Promise((resolve,reject)=>{
    frame.onload=resolve;frame.onerror=reject;
    frame.src='../reference/?state='+encodeURIComponent(state);
  });
  const doc=frame.contentDocument;
  await doc.fonts.ready;
  if(!doc.querySelector('#days button'))throw Error('未找到日历，请从题包根目录启动 HTTP 服务。');
  return doc;
}
async function suite(round,width,bad,source){
  const mobile=width===390;
  const grid=mobile?[27,75,123,171,219,267,315,363]:[185,283,381,479,577,675,773,871];
  function check(name,expected,actual,tolerance=0,evidence='reference/'){
    const numeric=[expected,actual].every(x=>Array.isArray(x)&&x.every(Number.isFinite))&&expected.length===actual.length;
    const delta=numeric?Math.max(0,...expected.map((x,i)=>Math.abs(x-actual[i]))):str(expected)===str(actual)?0:1;
    const pass=numeric?delta<=tolerance:delta===0;
    results.push({round,width,name,expected,actual,delta,tolerance,pass,evidence});
  }
  let doc;
  const q=s=>doc.querySelector(s), all=s=>Array.from(doc.querySelectorAll(s));
  const day=d=>'[data-day="'+d+'"]', slot=i=>'[data-slot="'+i+'"]';
  const press=(...selectors)=>selectors.forEach(s=>q(s).click());
  const pick=()=>[q('#month').textContent,Number(q('#days [aria-pressed=true]').dataset.day),q('.slot[aria-pressed=true] b').textContent,Number(q('#quantity').textContent),q('#amount').textContent];
  const rect=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
  const defaults=[['2027年3月',20,'19:30',2,'¥560'],['2027年4月',9,'19:30',1,'¥280'],['2027年5月',1,'14:30',1,'¥280']];
  for(const [i,state] of states.entries()){
    doc=await load(width,state);
    const path='inputs/frames/'+state+'-'+width+'.png';
    check('R5 '+state+' 初始值',defaults[i],pick(),0,path);
    check('R1 '+state+' 画布',[width,mobile?844:900],[doc.documentElement.scrollWidth,doc.documentElement.scrollHeight],0,path);
    check('R1 '+state+' 海报与两面板',mobile?[12,66,366,118,12,196,366,346,12,554,366,272]:[160,100,1120,176,160,300,736,520,920,300,360,520],['.poster','.calendar','.ticket'].flatMap(s=>rect(q(s))),1,path);
    const want=grid.slice(0,7).flatMap((x,j)=>[x,grid[j+1]]);
    if(bad&&i===0)want[0]+=3;
    const cells=all('#days>*');
    const bounds=els=>els.flatMap(el=>{const r=el.getBoundingClientRect();return [r.left,r.right]});
    check('R2 '+state+' 七列左右边界',want,bounds(cells.slice(0,7)),1,path);
    const rows=i===2?6:5;
    check('R2 '+state+' 其余行与星期对齐',[0],[Math.max(...bounds([...all('.week span'),...cells.slice(7)]).map((x,j)=>Math.abs(x-grid[Math.floor((j%14+1)/2)])))],1,path);
    check('R2 '+state+' 行数、首日、月末',[rows*7,[0,3,5][i],[31,30,31][i]],[cells.length,cells.indexOf(q(day(1))),all('[data-day]').length]);
    const shows=source.months['2027-0'+(3+i)].shows;
    const mismatches=[];
    for(let d=1;d<=[31,30,31][i];d++){
      const b=q(day(d)), pair=shows[d], total=pair?pair.reduce((a,x)=>a+x,0):0;
      if(!b||b.disabled!==(total===0)||b.querySelector('small').textContent!==(total?'余'+total+'张':pair?'售罄':'—')||b.classList.contains('few')!==(total>0&&total<=8))mismatches.push(d);
      if(total){
        b.click();
        if(q('#days [aria-pressed=true]')!==b || all('#days [aria-pressed=true]').length!==1)mismatches.push('选中'+d);
        for(const j of [0,1]){
          const option=q(slot(j));
          if(option.disabled!==(pair[j]===0)||option.querySelector('small').textContent!==(pair[j]?'余'+pair[j]+'张':'售罄'))mismatches.push([d,j]);
          if(pair[j]){
            option.click();
            if(q('.slot[aria-pressed=true]')!==option||all('.slot[aria-pressed=true]').length!==1)mismatches.push('场次'+d+'-'+j);
          }
        }
      }
    }
    check('R2/R3 '+state+' 逐日库存与可选性异常',[],mismatches,0,'inputs/schedule.json');
    check('R1 '+state+' 文字溢出',[],all('button,b,small,h2,li,.week span').filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent),0,path);
  }
  doc=await load(width,'invalid');
  check('R5 未知编号回到三月',defaults[0],pick());
  check('R3 禁用边界',[true,true,true],[q('#prev').disabled,q(day(1)).disabled,q(day(3)).disabled]);
  press('#prev',day(3),day(1));
  check('R3 空白日与售罄日不改选择',defaults[0],pick());
  press('#next','#next','#next');
  check('R5 五月止步',defaults[2],pick());
  check('R5 末月禁用',true,q('#next').disabled);
  press('#prev','#prev');
  check('R5 默认三月往返',defaults[0],pick());
  press(day(13),slot(0),'#plus','#plus','#plus');
  const march=['2027年3月',13,'14:30',4,'¥1120'];
  check('R3 四张封顶',march,pick());
  check('R3 加号禁用',true,q('#plus').disabled);
  press('#next',day(11),slot(1),'#plus');
  const april=['2027年4月',11,'14:30',1,'¥280'];
  check('R3 原场无票自动改选',april,pick());
  check('R3 库存仅一张',[true,true,true],[q('#plus').disabled,q('#minus').disabled,q(slot(1)).disabled]);
  press('#next',day(31),'#plus','#plus');
  const may=['2027年5月',31,'19:30',3,'¥840'];
  check('R5 六行月末',may,pick());
  press('#prev');check('R5 恢复四月',april,pick());
  press('#prev');check('R5 恢复自选三月',march,pick());
  press('#next','#next');check('R5 恢复五月',may,pick());
  press('#prev','#prev',day(14));
  check('R3 换日压至余量',['2027年3月',14,'14:30',1,'¥280'],pick());
  press(slot(1),'#plus','#plus');
  check('R3 两张上限',['2027年3月',14,'19:30',2,'¥560'],pick());
  press(slot(0),'#minus');
  check('R3 换场压至一张',['2027年3月',14,'14:30',1,'¥280'],pick());
  const before=pick();press('#confirm');
  check('R4 确认内容',true,q('dialog').open&&['海上来信','3月14日','周日','14:30','1 张','¥280','未下单'].every(t=>q('#message').textContent.includes(t)));
  press('dialog button','#help');
  check('R4 须知',true,q('dialog').open&&q('#message').textContent.includes('不收款'));
  press('dialog button');check('R4 关闭不改选择',before,pick());
  check('R4 关闭对话框',false,q('dialog').open);
  doc=await load(width,'S01');check('R5 刷新清空历史',defaults[0],pick());
}
async function run(bad){
  const controls=[$('#run'),$('#negative'),$('#download')];
  controls.forEach(x=>x.disabled=true);
  results=[];$('tbody').replaceChildren();$('#report').textContent='正在重放…';
  try{
    const source=await (await fetch('../inputs/schedule.json')).json();
    for(let round of [1,2])for(let w of sizes)await suite(round,w,bad,source);
    const fails=results.filter(r=>!r.pass);
    $('#report').textContent=results.length+' 项检查，'+fails.length+' 项失败。'+(bad?(fails.length===4&&fails.every(r=>r.name==='R2 S01 七列左右边界'&&r.delta===3)?'已捕获全部注入错误。':'错误对照异常。'):'');
    for(const r of [...fails,...results.filter(r=>r.pass)]){
      const row=$('tbody').insertRow();
      if(!r.pass)row.className='fail';
      for(const x of [r.round+' / '+r.width,r.name,r.expected,r.actual,r.delta,r.pass?'是':'否'])row.insertCell().textContent=str(x);
    }
    $('#download').disabled=false;
    return results;
  }catch(e){$('#report').textContent='检查中断：'+e.message;throw e}
  finally{$('#run').disabled=$('#negative').disabled=false}
}
$('#run').onclick=()=>run(false);
$('#negative').onclick=()=>run(true);
$('#download').onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(results,null,2)],{type:'application/json'}));
  a.download='replay.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);
};
for(const s of states)for(const w of sizes)$('#pair').add(new Option(s+'-'+w));
async function compare(id,file){
  const loadImage=async url=>{const im=new Image();im.src=url;await im.decode();return im};
  const a=await loadImage('../inputs/frames/'+id+'.png');
  const src=file?URL.createObjectURL(file):'../rubric/proof/'+id+'.png';
  let b;try{b=await loadImage(src)}finally{if(file)URL.revokeObjectURL(src)}
  if(a.width!==b.width||a.height!==b.height)throw Error('尺寸不符，应为 '+a.width+' × '+a.height);
  const c=$('canvas'); c.width=a.width;c.height=a.height;c.hidden=false;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  function pixels(img){ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height)}
  const ref=pixels(a),actual=pixels(b),diff=ctx.createImageData(a.width,a.height);
  let count=0;
  for(let i=0;i<diff.data.length;i+=4){
    let d=0;
    for(let k=0;k<3;k++)d=Math.max(d,Math.abs(ref.data[i+k]-actual.data[i+k]));
    if(d>24)count++;
    diff.data.set(d>24?[255,119,65,255]:[16,46,57,255],i);
  }
  ctx.putImageData(diff,0,0);
  const total=a.width*a.height,ratio=count/total;
  $('#stat').textContent=id+' · '+count+' / '+total+'，差异占比 '+(ratio*100).toFixed(4)+'%，'+(ratio<=.015?'通过':'未通过');
  return {id,count,total,ratio,limit:.015,pass:ratio<=.015};
}
$('#pixels').onclick=async()=>{
  try{await compare($('#pair').value,$('#upload').files[0])}
  catch(e){$('canvas').hidden=true;$('#stat').textContent=e.message}
};

