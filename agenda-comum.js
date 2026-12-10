// Componentes usados pela agenda pública e pelo painel da clínica.
window.Agenda = (() => {
  'use strict'
  const el = id => document.getElementById(id)
  function no(tag, classe, texto) {
    const n=document.createElement(tag); if(classe)n.className=classe; if(texto!=null)n.textContent=texto; return n
  }
  function botao(titulo,acao,classe='btn-leve') {
    const n=no('button',classe,titulo);n.type='button';n.addEventListener('click',()=>tentar(acao));return n
  }
  function aviso(msg='',erro=false) {
    const n=el('aviso'); n.hidden=!msg;n.textContent=msg;n.classList.toggle('erro',erro)
    if(erro && msg && !el('dialogo')?.open) n.scrollIntoView({block:'nearest'})
  }
  function erro(e) {
    if(el('dialogo')?.open) {
      let a=el('dialogo-conteudo').querySelector('.aviso-dialogo')
      if(!a){a=no('div','aviso-dialogo');a.setAttribute('role','alert');el('dialogo-conteudo').prepend(a)}
      a.textContent=e.message;a.scrollIntoView({block:'nearest'})
    } else aviso(e.message,true)
  }
  async function tentar(fn) {try{return await fn()}catch(e){erro(e)}}
  function ouvir(id,tipo,fn){el(id).addEventListener(tipo,e=>{if(tipo==='submit')e.preventDefault();tentar(()=>fn(e))})}
  async function api(rota,metodo='GET',dados) {
    return window.BancoAgenda.executar(rota,metodo,dados)
  }
  function opcoes(select,pares,inicial) {
    const antes=select.value;select.replaceChildren()
    if(inicial!==undefined)select.add(new Option(inicial,''))
    pares.forEach(p=>select.add(new Option(p.nome,String(p.id))))
    if([...select.options].some(o=>o.value===antes))select.value=antes
  }
  function campo(titulo,input){const l=no('label',null,titulo);l.append(input);return l}
  function input(tipo,valor=''){const n=no('input');n.type=tipo;n.value=valor;return n}
  function select(pares,inicial){const n=no('select');opcoes(n,pares,inicial);return n}
  const textoData=(data,op={day:'2-digit',month:'short'})=>new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',...op}).format(new Date(data+'T12:00:00Z'))
  const somar=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10)
  const atualFmt = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const futuro=r=>r.data+' '+r.inicio>atualFmt.format(new Date())
  const diaLongo=d=>textoData(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})
  const resumo=r=>textoData(r.data,{day:'2-digit',month:'2-digit',year:'numeric'})+' · '+r.inicio+'–'+r.fim+' · '+r.profissional
  const statuses={disponivel:'Disponível',pendente:'Aguardando confirmação',confirmado:'Confirmado',bloqueado:'Bloqueado',cancelado:'Cancelado'}
  const selo=s=>no('span','selo '+s,statuses[s]||s)
  const vazio=t=>no('p','vazio',t)
  const telefone=s=>s?.replace(/^(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3')||''
  const query=o=>new URLSearchParams(Object.entries(o).filter(([,v])=>v!==''&&v!=null)).toString()
  function alternar(id,sim){el(id).hidden=!sim}
  function pressionar(id,sim){el(id).setAttribute('aria-pressed',String(sim))}
  function dialogo(titulo,...filhos){
    const d=el('dialogo');el('dialogo-titulo').textContent=titulo;el('dialogo-conteudo').replaceChildren(...filhos)
    if(!d.open)d.showModal()
    return d
  }
  const fechar=()=>{if(el('dialogo').open) el('dialogo').close()}
  el('dialogo')?.querySelector('.fechar-dialogo').addEventListener('click',fechar)
  function formulario(rotulo,campos,gravar,classe='btn-verde') {
    const f=no('form','campos'),b=no('button',classe,rotulo);b.type='submit'
    f.append(...campos,b)
    f.addEventListener('submit',e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;tentar(()=>gravar()).finally(()=>{b.disabled=false})})
    return f
  }
  function confirmar(titulo,descricao,rotulo,gravar){
    const p=no('p',null,descricao)
    dialogo(titulo,p,formulario(rotulo,[],async()=>{await gravar();fechar()},'btn-alerta'),botao('Voltar',fechar,'link-botao'))
  }
  function acompanhar(atualizar){
    let timer
    const atualizarLogo=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!document.hidden)tentar(atualizar)},150)}
    const parar=window.BancoAgenda.observar(atualizarLogo)
    const t=setInterval(atualizarLogo,8000)
    window.addEventListener('focus',atualizarLogo)
    document.addEventListener('visibilitychange',atualizarLogo)
    window.addEventListener('pagehide',e=>{if(!e.persisted){clearInterval(t);parar()}},{once:true})
  }
  // Gera um evento para o calendário escolhido pelo paciente. A data do atendimento é de São Paulo.
  function calendario(r) {
    const stamp=(data,hora)=>data.replaceAll('-','')+'T'+hora.replace(':','')+'00'
    const linhas=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ana Nery Podologia//Agenda//PT-BR','CALSCALE:GREGORIAN',
      'BEGIN:VTIMEZONE','TZID:America/Sao_Paulo','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:-0300','TZOFFSETTO:-0300',
      'TZNAME:-03','END:STANDARD','END:VTIMEZONE','BEGIN:VEVENT','UID:consulta-'+r.id+'@ana-nery.local',
      'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;TZID=America/Sao_Paulo:'+stamp(r.data,r.inicio),
      'DTEND;TZID=America/Sao_Paulo:'+stamp(r.data,r.fim),'SUMMARY:Consulta de podologia','LOCATION:Ana Nery Podologia - Guarulhos',
      'BEGIN:VALARM','TRIGGER:-PT1H','ACTION:DISPLAY','DESCRIPTION:Lembrete de consulta','END:VALARM','END:VEVENT','END:VCALENDAR','']
    const url=URL.createObjectURL(new Blob([linhas.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
    const a=no('a');a.href=url;a.download='consulta-'+r.data+'.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
  }
  return {el,no,botao,aviso,erro,tentar,ouvir,api,opcoes,campo,input,select,textoData,somar,futuro,diaLongo,resumo,selo,
    vazio,telefone,query,alternar,pressionar,dialogo,fechar,formulario,confirmar,acompanhar,calendario,statuses}
})()
