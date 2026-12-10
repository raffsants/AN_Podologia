;(() => {
  'use strict'
  const {el,no,botao,aviso,tentar,ouvir,api,opcoes,campo,input,select,textoData,somar,futuro,diaLongo,resumo,selo,
    vazio,telefone,query,alternar,pressionar,dialogo,fechar,formulario,confirmar,acompanhar}=Agenda
  let config, logado=false, aba='agenda', visao='dia', escolhida, pacientes=[], seq=0, seqPac=0, debounce
  // Ao sair, limpe os dados do painel que estavam na página.
  function telaLogin(){
    logado=false;seq++;seqPac++;pacientes=[];fechar()
    for(const id of ['lista-agenda','lista-pacientes','total-agenda','dialogo-conteudo'])el(id).replaceChildren()
    el('busca-paciente').value=el('f-paciente').value='';el('senha').value=el('repetir-senha').value=''
    alternar('area-admin',false);alternar('login',true)
  }
  async function interno(rota,metodo,dados){
    try{return await api('admin/'+rota,metodo,dados)}catch(e){if(e.status===401)telaLogin();throw e}
  }
  function secao(alvo){
    aba=alvo;pressionar('aba-agenda',alvo==='agenda');pressionar('aba-pacientes',alvo==='pacientes')
    alternar('sec-agenda',alvo==='agenda');alternar('sec-pacientes',alvo==='pacientes')
  }
  async function cfg(){
    config=await api('config')
    const criar=!config.adminConfigurado
    el('titulo-login').textContent=criar?'Ative o painel da clínica':'Entrar no painel'
    el('instrucao-login').textContent=criar?'Digite e repita a senha inicial definida pelo responsável pelo site.':'Use a senha cadastrada no primeiro acesso da clínica.'
    el('enviar-login').textContent=criar?'Criar senha e entrar':'Entrar no painel'
    el('grupo-repetir').hidden=!criar;el('repetir-senha').required=criar;el('repetir-senha').disabled=!criar
    el('senha').minLength=criar?8:1;el('senha').autocomplete=criar?'new-password':'current-password'
    opcoes(el('f-prof'),config.profissionais,'Todas as profissionais');alternar('aviso-demo',config.demo)
  }
  function periodo(){
    if(visao==='dia')return {de:escolhida,ate:escolhida}
    const n=(new Date(escolhida+'T12:00:00Z').getUTCDay()+6)%7,de=somar(escolhida,-n)
    return {de,ate:somar(de,6)}
  }
  function desenharAgenda(rows,p) {
    el('titulo-periodo').textContent=visao==='dia'?diaLongo(escolhida):textoData(p.de)+' a '+textoData(p.ate,{day:'numeric',month:'long',year:'numeric'})
    el('total-agenda').textContent=rows.length+' '+(rows.length===1?'registro':'registros')
    const box=el('lista-agenda');box.replaceChildren();let anterior
    if(!rows.length){box.append(vazio('Nenhum horário ou consulta para este período e estes filtros.'));return}
    for(const r of rows){
      if(visao==='semana' && r.data!==anterior){box.append(no('h3','data-grupo',diaLongo(r.data)));anterior=r.data}
      const row=no('article','linha-agenda'),hora=no('div'),det=no('div'),acoes=no('div','linha-acoes')
      hora.append(no('strong',null,r.inicio+'–'+r.fim),no('p','info-linha',r.profissional))
      det.append(no('strong',null,r.paciente || (r.status==='bloqueado'?'Bloco bloqueado':'Horário livre')))
      if(r.servico)det.append(no('p','info-linha',r.servico+' · '+telefone(r.telefone)))
      if(futuro(r) && r.status!=='cancelado'){
        const b=botao('Gerenciar',()=>gerenciar(r))
        b.setAttribute('aria-label','Gerenciar '+r.inicio+' • '+(r.paciente||r.profissional))
        acoes.append(b)
      }
      row.append(hora,det,selo(r.status),acoes);box.append(row)
    }
  }
  async function carregarAgenda(){
    if(!logado)return
    const v=++seq,p=periodo(),rows=await interno('agenda?'+query({...p,status:el('f-status').value,profissional:el('f-prof').value,paciente:el('f-paciente').value}))
    if(v===seq && logado)desenharAgenda(rows,p)
  }
  async function atualizar(){
    if(!logado){if(location.hash==='#clinica')await cfg();return}
    await cfg()
    if(aba==='agenda')await carregarAgenda();else await carregarPacientes()
  }
  async function fim(msg){fechar();aviso(msg);await atualizar()}
  function mostrarCodigo(nome,codigo){
    const a=no('p',null,'Entregue este código a '+nome+' de forma privada. Ele permite acessar as consultas do paciente.'),
      c=no('code',null,codigo)
    dialogo('Código de acesso',a,c,no('p','texto-apoio','O código completo é exibido apenas agora.'),botao('Concluir',fechar,'btn-verde'))
  }
  async function marcarPaciente(r){
    const ps=await interno('pacientes')
    if(!ps.length){dialogo('Agendar para paciente',vazio('Cadastre um paciente antes de fazer a reserva.'),botao('Cadastrar paciente',()=>formPaciente()));return}
    const p=select(ps.map(x=>({id:x.id,nome:x.nome+' · '+telefone(x.telefone)})),'Selecione o paciente'),s=select(config.servicos.map(n=>({id:n,nome:n})),'Selecione o serviço')
    p.required=s.required=true
    dialogo('Agendar para paciente',no('p',null,resumo(r)),formulario('Agendar consulta',[campo('Paciente',p),campo('Serviço',s)],async()=>{
      await interno('agendamentos','POST',{horarioId:r.horarioId,horarioEsperado:r,pacienteId:Number(p.value),servico:s.value});await fim('Consulta registrada.')
    }))
  }
  function gerenciar(r){
    const p=no('p',null,resumo(r)),grupo=no('div','linha-acoes')
    if(r.id){
      if(r.status==='pendente')grupo.append(botao('Confirmar consulta',async()=>{await interno('agendamentos/'+r.id,'PATCH',{acao:'confirmar'});await fim('Consulta confirmada.')},'btn-verde'))
      grupo.append(botao('Reagendar',()=>formReagendar(r)),botao('Editar intervalo',()=>formHorario(r)),
        botao('Cancelar consulta',()=>confirmar('Cancelar consulta?',r.paciente+' · '+resumo(r)+'. O horário voltará ao catálogo.',
          'Confirmar cancelamento',async()=>{await interno('agendamentos/'+r.id,'PATCH',{acao:'cancelar'});await fim('Consulta cancelada.')}),'btn-alerta'))
    }else{
      if(r.status==='disponivel')grupo.append(botao('Agendar para paciente',()=>marcarPaciente(r),'btn-verde'))
      grupo.append(botao('Editar horário',()=>formHorario(r)),
        botao(r.status==='bloqueado'?'Liberar horário':'Bloquear horário',async()=>{
          await interno('horarios/'+r.horarioId,'PATCH',{bloqueado:r.status!=='bloqueado',consultaEsperada:0});await fim(r.status==='bloqueado'?'Horário liberado.':'Horário bloqueado.')
        }),
        botao('Remover bloco',()=>confirmar('Remover o bloco?',resumo(r)+'. O bloco deixará de aparecer na agenda.',
          'Remover bloco',async()=>{await interno('horarios/'+r.horarioId,'DELETE');await fim('Bloco removido.')}),'btn-alerta'))
    }
    dialogo(r.paciente||'Gerenciar horário',p,selo(r.status),grupo)
  }
  function formHorario(r){
    const d=input('date',r?.data || (escolhida>=config.hoje?escolhida:config.hoje)),ini=input('time',r?.inicio||'09:00'),fimHora=input('time',r?.fim||'09:45')
    d.min=config.hoje;ini.step=fimHora.step='60'
    const pro=select(config.profissionais);if(r)pro.value=r.profissionalId
    d.required=ini.required=fimHora.required=pro.required=true
    const dupla=no('div','campos dois');dupla.append(campo('Início',ini),campo('Fim',fimHora))
    const info=no('p','texto-apoio',r?.id?'A alteração também atualiza esta consulta do paciente.':'Segunda a sexta, das 08h às 18h. Sábado, das 08h às 14h.')
    const novoPro=no('details','opcional'), nomePro=input('text');nomePro.maxLength=80
    novoPro.append(no('summary',null,'Cadastrar outra profissional'),campo('Nome da profissional',nomePro),
      botao('Adicionar profissional',async()=>{const ret=await interno('profissionais','POST',{nome:nomePro.value})
        await cfg();opcoes(pro,config.profissionais);pro.value=ret.id;novoPro.open=false;nomePro.value=''}))
    const f=formulario(r?'Salvar alterações':'Criar horário',[campo('Data',d),dupla,campo('Profissional',pro),novoPro,info],async()=>{
      await interno(r?'horarios/'+r.horarioId:'horarios',r?'PATCH':'POST',{data:d.value,inicio:ini.value,fim:fimHora.value,
        profissionalId:Number(pro.value),...(r?{consultaEsperada:r.id||0}:{})})
      escolhida=d.value;el('dia-admin').value=escolhida;await fim(r?'Horário atualizado.':'Horário criado.')
    })
    dialogo(r?'Editar horário':'Novo horário',f)
  }
  async function formReagendar(r){
    const base=await api('config'),d=input('date',base.primeiraData||config.hoje),dest=no('select'),det=no('p','texto-apoio')
    d.min=config.hoje;d.required=dest.required=true
    let opcs=[],vez=0
    async function carregar(){
      const v=++vez;dest.replaceChildren();dest.disabled=true;det.textContent=''
      if(!d.value)return
      const rows=await api('horarios?'+query({de:d.value,ate:somar(d.value,6)}))
      if(v!==vez)return
      opcs=rows;opcoes(dest,opcs.map(h=>({id:h.id,nome:resumo(h)})),'Selecione o novo horário');dest.disabled=false
      det.textContent=rows.length?'São exibidos sete dias a partir da data escolhida.':'Nenhum horário disponível nessa semana. Selecione outra data.'
    }
    d.addEventListener('change',()=>tentar(carregar))
    dialogo('Reagendar consulta',no('p',null,'Horário atual: '+resumo(r)),formulario('Confirmar reagendamento',[campo('A partir de',d),campo('Novo horário',dest),det],async()=>{
      if(!dest.value)throw new Error('Selecione o horário de destino.')
      await interno('agendamentos/'+r.id,'PATCH',{acao:'remarcar',horarioId:Number(dest.value),horarioEsperado:opcs.find(h=>h.id===Number(dest.value))})
      escolhida=opcs.find(h=>h.id===Number(dest.value)).data;el('dia-admin').value=escolhida;await fim('Consulta reagendada.')
    }));await carregar()
  }
  function desenharPacientes(){
    const norm=x=>x.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    const termo=norm(el('busca-paciente').value.trim()),rows=pacientes.filter(p=>norm(p.nome+' '+p.telefone).includes(termo))
    const box=el('lista-pacientes');box.replaceChildren()
    if(!rows.length)box.append(vazio(termo?'Nenhum paciente encontrado para essa busca.':'Nenhum paciente cadastrado.'))
    for(const p of rows){
      const row=no('article','linha-paciente'),d=no('div'),acoes=no('div','linha-acoes')
      d.append(no('strong',null,p.nome),no('span','info-linha',telefone(p.telefone)))
      acoes.append(botao('Editar',()=>formPaciente(p)),botao('Novo código',()=>{
        const btn=botao('Gerar novo código',async()=>{
          const r=await interno('pacientes/'+p.id+'/codigo','POST',{});mostrarCodigo(p.nome,r.codigo)
        },'btn-verde')
        dialogo('Renovar código de acesso?',no('p',null,'Na demonstração, confirme o cadastro de '+p.nome+' antes de continuar. O código anterior e as sessões abertas perderão o acesso.'),btn)
      }),botao('Excluir',()=>confirmar('Excluir paciente?',p.nome+' e seu histórico serão removidos. Consultas futuras ativas precisam ser canceladas primeiro.',
        'Excluir paciente',async()=>{await interno('pacientes/'+p.id,'DELETE');await fim('Paciente excluído.')}),'btn-alerta'))
      row.append(d,acoes);box.append(row)
    }
  }
  async function carregarPacientes(){
    const v=++seqPac,rows=await interno('pacientes')
    if(v===seqPac && logado){pacientes=rows;desenharPacientes()}
  }
  function formPaciente(p){
    const nome=input('text',p?.nome||''),tel=input('tel',p?telefone(p.telefone):'')
    nome.required=tel.required=true;nome.minLength=2;nome.maxLength=100;tel.maxLength=22
    const d=formulario(p?'Salvar alterações':'Cadastrar paciente',[campo('Nome do paciente',nome),campo('Telefone com DDD',tel)],async()=>{
      const r=await interno(p?'pacientes/'+p.id:'pacientes',p?'PATCH':'POST',{nome:nome.value,telefone:tel.value})
      await fim(p?'Cadastro atualizado.':'Paciente cadastrado.');if(r.codigo)mostrarCodigo(r.nome,r.codigo)
    })
    dialogo(p?'Editar paciente':'Novo paciente',d)
  }
  async function entrar(){
    logado=true;alternar('area-admin',true);alternar('login',false);secao('agenda');await carregarAgenda()
  }
  async function dataEscolhida(d){if(!d)return;escolhida=d;el('dia-admin').value=d;await carregarAgenda()}
  async function mudarVisao(v){visao=v;pressionar('visao-dia',v==='dia');pressionar('visao-semana',v==='semana');await carregarAgenda()}
  ouvir('form-login','submit',async()=>{await api('admin/entrar','POST',{senha:el('senha').value,criar:!config.adminConfigurado,confirmacao:el('repetir-senha').value});el('form-login').reset();aviso('');await entrar()})
  ouvir('sair-admin','click',async()=>{await api('admin/sair','POST',{});telaLogin();aviso('Você saiu do painel.')})
  ouvir('aba-agenda','click',async()=>{secao('agenda');aviso('');await carregarAgenda()})
  ouvir('aba-pacientes','click',async()=>{secao('pacientes');aviso('');await carregarPacientes()})
  ouvir('visao-dia','click',()=>mudarVisao('dia'));ouvir('visao-semana','click',()=>mudarVisao('semana'))
  ouvir('anterior','click',()=>dataEscolhida(somar(escolhida,visao==='dia'?-1:-7)));ouvir('proximo','click',()=>dataEscolhida(somar(escolhida,visao==='dia'?1:7)))
  ouvir('hoje','click',()=>dataEscolhida(config.hoje));ouvir('dia-admin','change',()=>dataEscolhida(el('dia-admin').value))
  for(const id of ['f-status','f-prof'])ouvir(id,'change',carregarAgenda)
  ouvir('f-paciente','input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>tentar(carregarAgenda),150)})
  ouvir('limpar-filtros','click',async()=>{for(const id of ['f-status','f-prof','f-paciente'])el(id).value='';await carregarAgenda()})
  ouvir('novo-horario','click',()=>formHorario());ouvir('novo-paciente','click',()=>formPaciente())
  ouvir('busca-paciente','input',desenharPacientes)
  async function iniciar(){
    await cfg();escolhida=config.primeiraData||config.hoje;el('dia-admin').value=escolhida
    try{await api('admin/sessao');await entrar()}catch(e){if(e.status!==401)throw e;telaLogin()}
    document.addEventListener('sair-da-clinica',()=>{tentar(()=>api('admin/sair','POST',{}));telaLogin()})
    acompanhar(atualizar)
  }
  document.addEventListener('agenda-pronta',()=>tentar(iniciar),{once:true})
})()
