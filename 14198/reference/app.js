'use strict';
const $ = id => document.getElementById(id);
const icon = key => '<svg aria-hidden="true" viewBox="-1 0 22 22"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="'+paths[key]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el => el.innerHTML = icon(el.dataset.i));
const months = Object.keys(schedule.months);
const memories = months.map(id => [...schedule.months[id].default]);
const start = new URLSearchParams(location.search).get('state');
let index = Math.max(0,['S01','S02','S03'].indexOf(start));
const selection = () => memories[index];
const shows = () => schedule.months[months[index]].shows;
const seats = () => shows()[selection()[0]];
const cap = () => Math.min(schedule.limit, seats()[selection()[1]]);
const left = k => k ? '余'+k+'张' : '售罄';
const tick = '<i>'+icon('check')+'</i>';
function calendar() {
  const [year, month] = months[index].split('-').map(Number);
  $('month').textContent = year+'年'+month+'月';
  $('prev').disabled = index === 0;
  $('next').disabled = index === months.length-1;
  const offset = (new Date(year,month-1,1).getDay()+6)%7;
  const end = new Date(year,month,0).getDate();
  const cells = document.createDocumentFragment();
  for (let i=0; i<Math.ceil((offset+end)/7)*7; i++) {
    const d = i-offset+1;
    if (d<1 || d>end) {
      cells.append(document.createElement('span'));
      continue;
    }
    const a = shows()[d];
    const stock = a ? a[0]+a[1] : 0;
    const b = document.createElement('button');
    b.dataset.day = d;
    b.disabled = !stock;
    b.classList.toggle('few',stock>0 && stock<=schedule.scarce);
    b.setAttribute('aria-label',month+'月'+d+'日，'+(a ? left(stock) : '无演出'));
    b.innerHTML = '<b>'+d+'</b><small>'+(a ? left(stock) : '—')+'</small>';
    b.onclick = () => {
      const s = selection();
      s[0] = d;
      if (!a[s[1]]) s[1] = a[0] ? 0 : 1;
      s[2] = Math.min(s[2],cap());
      update();
    };
    cells.append(b);
  }
  $('days').replaceChildren(cells);
  update();
}
schedule.times.forEach((time,i)=>{
  const b = document.createElement('button');
  b.className='slot';
  b.dataset.slot=i;
  b.onclick=()=>{
    const s=selection();
    s[1]=i;
    s[2]=Math.min(s[2],cap());
    update();
  };
  $('slots').append(b);
});
function update() {
  const [d,slot,q] = selection();
  const [year,month] = months[index].split('-').map(Number);
  const weekday = '日一二三四五六'[new Date(year,month-1,d).getDay()];
  for (const btn of $('days').querySelectorAll('button')) {
    const active = +btn.dataset.day===d;
    btn.setAttribute('aria-pressed',active);
    btn.querySelector('i')?.remove();
    if (active) btn.insertAdjacentHTML('beforeend',tick);
  }
  $('date').textContent = month+'月'+d+'日  周'+weekday;
  Array.from($('slots').children).forEach((btn,i)=>{
    const k=seats()[i];
    btn.disabled=!k;
    btn.setAttribute('aria-pressed',i===slot);
    btn.innerHTML='<b>'+schedule.times[i]+'</b><small>'+left(k)+'</small>'+(i===slot?tick:'');
  });
  $('quantity').textContent=q;
  $('minus').disabled=q<=1;
  $('plus').disabled=q>=cap();
  $('detail').textContent='¥'+schedule.price+' × '+q;
  $('amount').textContent='¥'+schedule.price*q;
  $('summary').textContent=$('date').textContent+' '+schedule.times[slot]+'，标准票 '+q+' 张，合计 '+$('amount').textContent;
}
$('prev').onclick=()=>{if(index>0){index--;calendar()}};
$('next').onclick=()=>{if(index<months.length-1){index++;calendar()}};
$('minus').onclick=()=>{if(selection()[2]>1){selection()[2]--;update()}};
$('plus').onclick=()=>{if(selection()[2]<cap()){selection()[2]++;update()}};
function show(title,body) {
  $('heading').textContent=title;
  $('message').textContent=body;
  document.querySelector('dialog').showModal();
}
$('help').onclick=()=>show('购票须知','标准票每张 280 元，每场最多选 4 张。日历显示当日两场余票总数，剩余 1 至 8 张时标为紧张。“—” 表示当天没有演出。\n\n切换月份会保留本页各月的选择，刷新后重置。这里仅供模拟选票，不收款、不锁座。');
$('confirm').onclick=()=>show('选票确认','音乐剧《海上来信》\n潮汐剧场 · 大剧场\n2027年'+$('summary').textContent+'\n\n本次为模拟选票，未下单或扣款。');
calendar();

