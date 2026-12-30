import { Director, names, moods } from './director.js';
import { Radio } from './player.js';
import { lines } from './bank.js';
import {spree} from './spree.js';

const $=id=>document.getElementById(id);
const channel=new EventTarget();
const send=(type,detail={})=>channel.dispatchEvent(new CustomEvent(type,{detail}));
const radio=new Radio(line=>{
	$('who').textContent=line?.name ?? 'CH 03 · STANDBY';
	$('speech').textContent=line?.text ?? 'Channel clear';
	if (!line) return;
	const entry=document.createElement('li');
	entry.textContent=line.name+' / '+line.text;
	$('log').prepend(entry);
	if ($('log').children.length>30) $('log').lastChild.remove();
});
const desk=new Director(channel,radio);
let sequence=[], previous=performance.now(), token=0;
async function run(fn) {
	const ticket=++token;
	if (!radio.ctx) {
		const ctx=new AudioContext(), compressor=ctx.createDynamicsCompressor();
		compressor.connect(ctx.destination);
		radio.unlock(ctx,compressor);
	}
	await radio.ctx.resume();
	await Promise.all([radio.ready,radio.spreeReady]);
	if(ticket!==token) return;
	$('status').textContent=radio.bank?'Local bank · Flite scratch voices':'Audio unavailable · Captions only';
	fn();
}
function cut(){ token++; sequence=[]; desk.clear(); }
function alarm(){
	send('job.started',{jobId:'corner_store'});
	send('police.heatChanged',{currentLevel:1});
}
function incident(type,detail){
	if(!desk.alert) send('police.heatChanged',{currentLevel:1});
	send(type,detail);
}
for(const [id,level] of [['liquor',2],['jewels',3],['bank',4]]) {
	$(id).onclick=()=>run(()=>{
		sequence=[];
		send('job.started',{jobId:id});
		send('police.heatChanged',{currentLevel:level});
		send('police.deployed',{level});
	});
}
$('start').onclick=()=>run(()=>{sequence=[];alarm();});
$('reset').onclick=()=>{cut();desk.reset();$('log').replaceChildren();$('speech').textContent='Shift reset';};
$('stop').onclick=()=>{cut();$('speech').textContent='Channel clear';};
$('meltdown').onclick=()=>run(()=>{
	desk.reset();alarm();
	sequence=[5,11,17,22].map(at=>({at,officerId:0,target:'partner',partnerId:1}));
});
$('chase').onclick=()=>run(()=>{
	desk.reset();alarm();
	sequence=[[5,'block',3],[10,'leak',3],[15,'friendly',0,3],[21,'wrecked',0],[32,'borrow',0]]
		.map(([at,kind,officerId,partnerId])=>({at,kind,officerId,partnerId}));
});
names.slice(0,4).forEach((n,i)=>$('unit').add(new Option(n,i)));
for(const [id,[actor,text]] of Object.entries({...lines,...spree})) $('take').add(new Option(names[actor]+' / '+text,id));
$('play').onclick=()=>run(()=>{cut();desk.until=desk.now+radio.play($('take').value,desk.now,desk.mood);});
$('grit').oninput=e=>radio.grit=e.target.value/100;
$('bleed').oninput=e=>radio.bleed=e.target.value/100;
$('volume').oninput=e=>radio.level=e.target.value/100;
for(const [label,type,detail] of [
	...Object.entries({ride:'Hood ride',wrecked:'Wreck cruiser',borrow:'Borrow car',friendly:'Cruiser pileup',claim:'Disputed arrest',miss:'Miss tackle',block:'Block lane',leak:'Miss blockade',medic:'Medic request',jam:'Boxed in',open:'Open mic'}).map(([kind,label])=>[label,'police.incident',{kind}]),
	['Spike hit','police.spikes'],['Pump blast','street.blast'],
	['Hit shopper','police.collision',{target:'shopper'}],['Tackle partner','police.collision',{target:'partner'}],
	['Crew ejected','crew.ejected'],['Heavy crash','vehicle.crash',{impactSpeed:19}],
	['Cuff suspect','crew.arrested'],['Suspect rescued','crew.rescued'],
	['Break window','store.broken',{kind:'window'}],['Lose bumper','vehicle.partLost',{part:'bumper'}]
]){
	const button=document.createElement('button');
	button.textContent=label;
	button.onclick=()=>run(()=>{
		const officerId=Number($('unit').value);
		incident(type,{...detail,officerId,partnerId:detail?.target==='partner'||['claim','friendly','jam'].includes(detail?.kind)?officerId^1:undefined});
	});
	$('keys').append(button);
}
function frame(now){
	if(sequence.length && desk.now>=sequence[0].at) incident(sequence[0].kind?'police.incident':'police.collision',sequence.shift());
	desk.tick(Math.min(.2,(now-previous)/1000));previous=now;
	const quiet=Math.ceil(desk.quiet-desk.now);
	$('mood').textContent=moods[desk.mood]+(quiet>0?' / Silence '+quiet+'s':'');
	document.querySelectorAll('i').forEach((lamp,i)=>lamp.classList.toggle('on',i<=desk.mood));
	$('counts').textContent=desk.mistakes.map((n,i)=>names[i].split(' ')[0]+' '+n).join('   ·   ');
	requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
