// Copy button of a ```prompt block: the block's text to the clipboard, GA prompt_copy { i, page }.
const PROMPT_COPY_JS = `document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.prompt-copy');if(!b)return;var pre=b.closest('.pp')?b.closest('.pp').querySelector('pre'):b.parentNode,t=pre.querySelector('code').textContent.replace(/\\n$/,''),o=b.textContent;function ok(){b.textContent='\u2713';setTimeout(function(){b.textContent=o},1500)}function old(){try{var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}catch(x){}}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,old);else old();if(window.gaEvent)window.gaEvent('prompt_copy',{i:[].indexOf.call(document.querySelectorAll('pre.prompt'),pre)+1,lv:(document.querySelector('.pp-lv [aria-pressed=true]')||{}).textContent||'',page:location.pathname})});` + `
(function(){
  // The speaking prompts page: the level buttons fill in the prompts' [JLPT N…] slot; other [slots] are marked as the reader's to change.
  var box=document.querySelector('.pp-lv');if(!box)return;
  var L=box.getAttribute('data-pp')==='en'?{
    N5:'JLPT N5. Use only the most basic words and です・ます, one short sentence per turn, and speak very slowly and clearly',
    N4:'JLPT N4. Use basic words and grammar, one or two sentences per turn, a little slowly',
    N3:'JLPT N3. Ordinary everyday Japanese, no difficult kanji compounds or idioms, two or three sentences per turn, slightly slower than normal',
    N2:'JLPT N2. Normal speed and vocabulary; keigo and slightly formal expressions are fine',
    N1:'JLPT N1. Talk as Japanese people do with each other: idioms, keigo and casual speech are all fine'}:{
    N5:'JLPT N5。只用最基本的词和「です・ます」，每次只说一句短句，说得很慢、很清楚',
    N4:'JLPT N4。用基本的词和语法，每次 1～2 句，说慢一点',
    N3:'JLPT N3。用日常会话的普通说法，不用难的汉语词和惯用语，每次 2～3 句，比正常语速稍慢',
    N2:'JLPT N2。正常的语速和用词，可以用敬语和稍微正式的说法',
    N1:'JLPT N1。像日本人之间聊天一样说，惯用语、敬语、口语体都可以用'};
  document.querySelectorAll('pre.prompt code').forEach(function(c){
    var parts=c.textContent.split(/(\\[[^\\]]+\\])/);c.textContent='';
    parts.forEach(function(p){if(p.charAt(0)!=='['){c.appendChild(document.createTextNode(p));return}var s=document.createElement('span'),lv=/^\\[JLPT N\\d/.test(p);s.className=lv?'pp-lvl':'pp-slot';s.textContent=p;c.appendChild(s)});
  });
  function set(v){box.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-lv')===v?'true':'false')});document.querySelectorAll('.pp-lvl').forEach(function(s){s.textContent=L[v]})}
  var v=null;try{v=localStorage.getItem('jp_sb_lv')||(JSON.parse(localStorage.getItem('jp_up')||'null')||{}).lv}catch(e){}
  set(L[v]?v:'N4');box.hidden=false;
  box.addEventListener('click',function(e){var b=e.target.closest('button');if(b)set(b.getAttribute('data-lv'))});
})();`;

module.exports = { PROMPT_COPY_JS };
