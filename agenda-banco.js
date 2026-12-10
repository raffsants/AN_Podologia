// Todas as leituras e alterações da agenda passam pela API PHP do próprio site.
window.BancoAgenda = (() => {
  const ouvintes = new Set()

  async function executar(rota, metodo = 'GET', dados = {}) {
    if (location.protocol === 'file:') {
      throw new Error('Abra a página pelo endereço do site na hospedagem.')
    }
    const [caminho, filtros] = rota.split('?')
    const parametros = new URLSearchParams(filtros)
    parametros.set('rota', caminho)
    const opcoes = {method: metodo, credentials: 'same-origin', cache: 'no-store'}
    if (metodo !== 'GET') {
      opcoes.headers = {'Content-Type': 'application/json', 'X-Agenda': '1'}
      opcoes.body = JSON.stringify(dados)
    }
    let resposta, resultado
    try {
      resposta = await fetch('api/index.php?' + parametros, opcoes)
      resultado = await resposta.json()
    } catch {
      throw new Error('Confira se o PHP está ativo na hospedagem.')
    }
    if (!resposta.ok) {
      const erro = new Error(resultado.erro || 'Não foi possível concluir a solicitação.')
      erro.status = resposta.status
      throw erro
    }
    if (metodo !== 'GET') {
      for (const atualizar of ouvintes) atualizar()
    }
    return resultado
  }

  function observar(atualizar) {
    ouvintes.add(atualizar)
    return () => ouvintes.delete(atualizar)
  }
  return {executar, observar}
})()
