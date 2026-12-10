;(() => {
  'use strict'
  const {el,fechar,aviso}=window.Agenda
  let pronta=false,clinica=null
  function mostrar(){
    const c=location.hash==='#clinica'
    if(clinica===true&&!c)document.dispatchEvent(new Event('sair-da-clinica'))
    clinica=c;fechar();aviso('')
    const titulo=c?'Área da clínica':'Agendamentos'
    el('titulo-pagina').textContent=el('caminho-agenda').textContent=titulo
    document.title=titulo+' | Ana Nery Podologia'
    el('intro-pagina').textContent=c?'Organize os horários e acompanhe as solicitações dos pacientes.':'Escolha um horário com a podóloga ou acompanhe suas consultas.'
    el('vista-paciente').hidden=!pronta||c;el('vista-clinica').hidden=!pronta||!c
    el('trocar-area').textContent=c?'Área do paciente':'Área da clínica';el('trocar-area').href=c?'#paciente':'#clinica'
    if(c)el('menu-agenda').removeAttribute('aria-current');else el('menu-agenda').setAttribute('aria-current','page')
  }
  window.addEventListener('hashchange',()=>{if(['','#paciente','#clinica'].includes(location.hash)){mostrar();window.scrollTo(0,0)}})
  document.querySelector('.pular').addEventListener('click',e=>{e.preventDefault();el('principal').focus()})
  async function iniciar() {
    try {
      await BancoAgenda.executar('config')
      pronta = true
      el('falha-banco').hidden = true
      mostrar()
      document.dispatchEvent(new Event('agenda-pronta'))
    } catch (e) {
      el('falha-banco').hidden = false
      aviso(e.message, true)
    }
  }
  el('reconectar').addEventListener('click', iniciar)
  mostrar()
  iniciar()
})()
