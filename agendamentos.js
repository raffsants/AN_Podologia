;(() => {
  'use strict'
  const {el,no,botao,aviso,tentar,ouvir,api,opcoes,textoData,somar,futuro,diaLongo,resumo,selo,vazio,query,
    alternar,pressionar,confirmar,acompanhar,calendario}=Agenda
  let config, inicio, dia, lista=[], escolhido=null, sessao=null, consultas=[], remarcando=null, aba='agendar', sequencia=0, enviando=false, voltarAoFormulario=false
  function mostrarAba(alvo){
    aba=alvo
    for(const [k,p] of [['agendar','painel-agendar'],['minhas','painel-minhas']]){
      pressionar(k==='agendar'?'aba-agendar':'aba-minhas',k===alvo);alternar(p,k===alvo)
    }
    if(alvo==='minhas') alternar('confirmacao',false)
  }
  function campos(){
    const editar=Boolean(remarcando), nova=!editar && !sessao
    alternar('modo-remarcar',editar);alternar('grupo-servico',!editar);alternar('dados-novos',nova);alternar('paciente-ativo',!editar && !!sessao)
    el('servico').disabled=editar
    el('nome-publico').disabled=el('telefone-publico').disabled=!nova
    el('titulo-dados').textContent=editar?'Confirme a alteração':'Dados da consulta'
    if(sessao)el('paciente-ativo').textContent='Agendamento para '+sessao.nome+'. Seus dados já estão cadastrados.'
    if(editar)el('origem-remarcar').textContent='Horário atual: '+resumo(remarcando)+'. Escolha a nova data e confirme a alteração.'
    el('resumo-escolha').textContent=escolhido?resumo(escolhido):'Selecione um horário disponível para continuar.'
    el('reservar').textContent=editar?'Confirmar novo horário':'Solicitar agendamento'
    el('reservar').disabled=enviando||!escolhido
  }
  function dias(){
    const box=el('dias-publicos');box.replaceChildren()
    for(let i=0;i<7;i++){
      const d=somar(inicio,i)
      const b=botao('',()=>{dia=d;escolhido=null;desenhar();el('dias-publicos').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})},'dia')
      b.setAttribute('aria-label',diaLongo(d));b.setAttribute('aria-pressed',String(d===dia))
      b.append(no('span',null,textoData(d,{weekday:'short'}).replace('.','')),no('b',null,d.slice(-2)))
      box.append(b)
    }
  }
  function desenhar(){
    dias()
    el('data-extenso').textContent=diaLongo(dia)
    const box=el('lista-horarios');box.replaceChildren()
    const visiveis=lista.filter(h=>h.data===dia), varios=new Set(visiveis.map(h=>h.profissionalId)).size>1
    if(!visiveis.length){
      const mensagem=vazio(config.primeiraData?'Sem horários disponíveis neste dia. Escolha outra data.':'Ainda não há horários abertos na agenda. ')
      if(!config.primeiraData){const contato=no('a',null,'Fale com a clínica.');contato.href='contato.html';mensagem.append(contato)}
      box.append(mensagem)
    }
    for(const h of visiveis){
      const b=botao('',()=>{escolhido=h;desenhar();el('lista-horarios').querySelector('[aria-pressed="true"]')?.focus()},'hora')
      b.setAttribute('aria-pressed',String(h.id===escolhido?.id));b.setAttribute('aria-label',h.inicio+' às '+h.fim+' com '+h.profissional)
      b.append(no('span',null,h.inicio));if(varios)b.append(no('small',null,h.profissional))
      box.append(b)
    }
    campos()
  }
  async function carregarHorarios(){
    const vez=++sequencia
    const result=await api('horarios?'+query({de:inicio,ate:somar(inicio,6),profissional:el('prof-publico').value}))
    if(vez!==sequencia)return
    lista=result
    if(escolhido && !lista.some(h=>h.id===escolhido.id && resumo(h)===resumo(escolhido))){
      escolhido=null
      if(!enviando && aba==='agendar') aviso('A disponibilidade mudou. Selecione um horário da lista.')
    }
    // A atualização ao vivo preserva o foco do botão de dia/horário durante a navegação por teclado.
    const foco=document.activeElement, grupo=foco.closest?.('#dias-publicos,#lista-horarios')?.id, label=foco.getAttribute?.('aria-label')
    desenhar()
    if(grupo && label){const b=[...el(grupo).querySelectorAll('button')].find(n=>n.getAttribute('aria-label')===label);b?.focus({preventScroll:true})}
  }
  function cancelarModo(){remarcando=null;escolhido=null;campos()}
  function linhaConsulta(r,acoes){
    const row=no('article','linha-agenda'),d=no('div'),det=no('div'),botoes=no('div','linha-acoes')
    d.append(no('strong',null,textoData(r.data,{day:'2-digit',month:'short',year:'numeric'})),no('p','info-linha',r.inicio+'–'+r.fim))
    det.append(no('strong',null,r.servico),no('p','info-linha',r.profissional))
    if(acoes){
      botoes.append(botao('Remarcar',async()=>{
        remarcando=r;escolhido=null;mostrarAba('agendar');aviso('');const cfg=await api('config')
        dia=inicio=cfg.primeiraData||cfg.hoje;el('dia-publico').value=inicio;await carregarHorarios()
        el('modo-remarcar').scrollIntoView({block:'center'})
      }),botao('Cancelar',()=>confirmar('Cancelar consulta?',resumo(r)+'. O horário ficará disponível para outro paciente.','Cancelar consulta',async()=>{
        await api('paciente/agendamentos/'+r.id,'PATCH',{acao:'cancelar'});aviso('Consulta cancelada.');await atualizarSessao()
      })))
      if(r.status==='confirmado')botoes.append(botao('Adicionar ao calendário',()=>calendario(r)))
    }
    row.append(d,det,selo(r.status),botoes);return row
  }
  function desenharConsultas(){
    alternar('entrar-paciente',!sessao);alternar('consultas-paciente',!!sessao)
    if(!sessao){
      for(const id of ['nome-sessao','consultas-futuras','consultas-passadas','paciente-ativo'])el(id).replaceChildren()
      return
    }
    el('nome-sessao').textContent=sessao.nome
    const futuras=consultas.filter(r=>futuro(r)&&r.status!=='cancelado'),anteriores=consultas.filter(r=>!futuras.includes(r)).reverse()
    for(const [id,rows,acoes] of [['consultas-futuras',futuras,true],['consultas-passadas',anteriores,false]]){
      const box=el(id);box.replaceChildren(...rows.map(r=>linhaConsulta(r,acoes)))
      if(!rows.length)box.append(vazio(acoes?'Você ainda não tem consultas futuras.':'Nenhuma consulta no histórico.'))
    }
  }
  let versaoSessao=0
  async function atualizarSessao(){
    const versao=++versaoSessao
    try{const d=await api('paciente/consultas');if(versao!==versaoSessao)return;sessao=d.paciente;consultas=d.agendamentos}
    catch(e){if(versao!==versaoSessao)return;if(e.status!==401)throw e;
      if(sessao){el('novo-codigo').textContent='';el('resumo-recibo').textContent='';alternar('confirmacao',false)}
      sessao=null;consultas=[];remarcando=null}
    desenharConsultas();campos()
  }
  async function gravar(){
    if(!escolhido || enviando)return
    enviando=true;campos();aviso('')
    try{
      if(remarcando){
        await api('paciente/agendamentos/'+remarcando.id,'PATCH',{acao:'remarcar',horarioId:escolhido.id,horarioEsperado:escolhido})
        cancelarModo();mostrarAba('minhas');aviso('Consulta remarcada. A nova data aguarda confirmação da clínica.')
      }else{
        const r=await api('agendamentos','POST',{horarioId:escolhido.id,horarioEsperado:escolhido,servico:el('servico').value,nome:el('nome-publico').value,telefone:el('telefone-publico').value})
        el('resumo-recibo').textContent=resumo(r.agendamento)+' · '+r.agendamento.servico+'. Aguardando confirmação da clínica.'
        el('novo-codigo').textContent=r.codigo||'';alternar('chave-recibo',!!r.codigo);alternar('confirmacao',true)
        el('form-reserva').reset();escolhido=null;el('confirmacao').focus()
      }
      await Promise.all([atualizarSessao(),carregarHorarios()])
    }catch(e){if(e.status===409)await carregarHorarios();if(e.status===401)await atualizarSessao();throw e}
    finally{enviando=false;campos()}
  }
  ouvir('aba-agendar','click',()=>{mostrarAba('agendar');aviso('')})
  ouvir('aba-minhas','click',async()=>{voltarAoFormulario=false;mostrarAba('minhas');cancelarModo();aviso('');await atualizarSessao()})
  ouvir('ja-paciente','click',()=>{voltarAoFormulario=true;mostrarAba('minhas');el('codigo-paciente').focus()})
  ouvir('sair-remarcar','click',()=>{cancelarModo();mostrarAba('minhas')})
  ouvir('ver-recibo','click',async()=>{mostrarAba('minhas');await atualizarSessao()})
  ouvir('outra-reserva','click',async()=>{cancelarModo();mostrarAba('agendar');aviso('');await carregarHorarios()})
  ouvir('form-reserva','submit',gravar)
  ouvir('form-codigo','submit',async()=>{await api('paciente/entrar','POST',{codigo:el('codigo-paciente').value});el('form-codigo').reset();aviso('');await atualizarSessao()
    if(voltarAoFormulario){voltarAoFormulario=false;mostrarAba('agendar');await carregarHorarios();el('servico').focus()}})
  ouvir('sair-paciente','click',async()=>{
    await api('paciente/sair','POST',{});el('novo-codigo').textContent='';el('resumo-recibo').textContent='';alternar('confirmacao',false);cancelarModo()
    await atualizarSessao();aviso('Você saiu da área do paciente.')
  })
  ouvir('copiar-codigo','click',async()=>{try{await navigator.clipboard.writeText(el('novo-codigo').textContent);aviso('Código copiado.')}catch{aviso('Selecione o código exibido e copie para um local seguro.')}})
  ouvir('dia-publico','change',async()=>{
    const v=el('dia-publico').value;if(!v||v<config.hoje){el('dia-publico').value=inicio;return}
    inicio=dia=v;escolhido=null;campos();await carregarHorarios()
  })
  ouvir('prof-publico','change',async()=>{escolhido=null;campos();await carregarHorarios()})
  async function iniciar(){
    config=await api('config');inicio=dia=config.primeiraData||config.hoje
    el('dia-publico').value=inicio;el('dia-publico').min=config.hoje
    opcoes(el('servico'),config.servicos.map(s=>({id:s,nome:s})),'Selecione o serviço')
    opcoes(el('prof-publico'),config.profissionais,'Todas as profissionais')
    alternar('aviso-demo',config.demo);await Promise.all([carregarHorarios(),atualizarSessao()])
    acompanhar(async()=>{
      config=await api('config');opcoes(el('prof-publico'),config.profissionais,'Todas as profissionais')
      if(inicio<config.hoje){inicio=dia=config.hoje;el('dia-publico').value=inicio}el('dia-publico').min=config.hoje
      await Promise.all([carregarHorarios(),sessao||aba==='minhas'?atualizarSessao():null])
    })
  }
  document.addEventListener('agenda-pronta',()=>tentar(iniciar),{once:true})
})()
