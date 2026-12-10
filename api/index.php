<?php
declare(strict_types=1);
require_once __DIR__.'/regras.php';
ini_set('display_errors', '0');
date_default_timezone_set('America/Sao_Paulo');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
session_name('ANA_NERY_AGENDA');
session_start(['use_strict_mode'=>1, 'cookie_httponly'=>true, 'cookie_samesite'=>'Strict',
    'cookie_secure'=>!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'cookie_path'=>dirname($_SERVER['SCRIPT_NAME']).'/']);

function painel(): array {
    [$de,$ate] = periodo();
    $prof = (int)($_GET['profissional'] ?? 0);
    $status = texto($_GET['status'] ?? '');
    $nome = texto($_GET['paciente'] ?? '');
    $sql = CONSULTAS.' WHERE a.data BETWEEN ? AND ? AND (?=0 OR a.profissional_id=?)
        AND LOCATE(?,CONCAT(p.nome,CHAR(32),p.telefone))>0';
    $rows = executar($sql, [$de,$ate,$prof,$prof,$nome])->fetchAll();
    if ($nome === '') {
        $vagas = executar(BLOCOS.' WHERE h.data BETWEEN ? AND ? AND (?=0 OR h.profissional_id=?) AND a.id IS NULL',
            [$de,$ate,$prof,$prof]);
        foreach ($vagas as $h) {
            $h['horarioId'] = $h['id'];
            $h['status'] = $h['bloqueado'] ? 'bloqueado' : 'disponivel';
            unset($h['id'], $h['reserva']);
            $rows[] = $h;
        }
    }
    if ($status !== '') $rows = array_values(array_filter($rows, fn($r) => $r['status'] === $status));
    usort($rows, fn($x,$y) => [$x['data'],$x['inicio'],$x['profissional']] <=> [$y['data'],$y['inicio'],$y['profissional']]);
    return $rows;
}

function rota(string $r, string $m, array $b): array {
    global $db, $config;
    $op = $m.' '.$r;
    $livres = BLOCOS.' WHERE a.id IS NULL AND h.bloqueado=0 AND TIMESTAMP(h.data,h.inicio)>?';
    $agora = date('Y-m-d H:i:s');
    if ($op === 'GET config') {
        $primeira = linha($livres.' ORDER BY h.data,h.inicio LIMIT 1', [$agora]);
        return ['hoje'=>date('Y-m-d'), 'primeiraData'=>$primeira['data'] ?? null,
            'profissionais'=>executar('SELECT id,nome FROM an_profissionais ORDER BY nome')->fetchAll(),
            'servicos'=>SERVICOS, 'demo'=>true, 'fuso'=>'America/Sao_Paulo',
            'adminConfigurado'=>(bool)buscar('SELECT senha_hash FROM an_clinica WHERE id=1', [])['senha_hash']];
    }
    if ($op === 'GET horarios') {
        [$de,$ate] = periodo();
        $prof = (int)($_GET['profissional'] ?? 0);
        return executar($livres.' AND h.data BETWEEN ? AND ? AND (?=0 OR h.profissional_id=?)
            ORDER BY h.data,h.inicio,pr.nome', [$agora,$de,$ate,$prof,$prof])->fetchAll();
    }
    if ($op === 'POST admin/entrar') {
        $hash = buscar('SELECT senha_hash FROM an_clinica WHERE id=1', [])['senha_hash'];
        $senha = $b['senha'] ?? null;
        exigir(is_string($senha) && strlen($senha)<=72, 400, 'Confira a senha. Use até 72 bytes.');
        if ($hash === null) {
            $inicial = $config['senha_inicial'] ?? '';
            exigir($inicial !== '' && hash_equals($inicial, $senha), 403, 'Confira a senha inicial do painel com o responsável pelo site.');
            exigir(($b['criar'] ?? false) === true && $senha === ($b['confirmacao'] ?? null)
                && preg_match_all('/./us',$senha)>=8, 400, 'Digite a mesma senha de pelo menos 8 caracteres nos dois campos.');
            executar('UPDATE an_clinica SET senha_hash=? WHERE id=1', [password_hash($senha,PASSWORD_DEFAULT)]);
        } else {
            exigir(password_verify($senha,$hash),401,'Senha incorreta.');
        }
        session_regenerate_id(true);
        $_SESSION['admin'] = true;
        return ['ok'=>true];
    }
    if ($op === 'POST admin/sair') {
        unset($_SESSION['admin']);
        return ['ok'=>true];
    }
    if ($op === 'POST paciente/entrar') {
        $hash = hashCodigo(texto($b['codigo'] ?? ''));
        $p = linha('SELECT id FROM an_pacientes WHERE codigo_hash=?', [$hash]);
        exigir($p,401,'Código de acesso inválido.');
        session_regenerate_id(true);
        $_SESSION['paciente'] = $p['id'];
        $_SESSION['codigo_hash'] = $hash;
        return ['ok'=>true];
    }
    if ($op === 'POST paciente/sair') {
        unset($_SESSION['paciente'],$_SESSION['codigo_hash']);
        return ['ok'=>true];
    }
    if ($op === 'POST agendamentos') return reservar($b,false);
    if ($op === 'GET paciente/consultas') {
        $p = pacienteAtual();
        return ['paciente'=>$p,'agendamentos'=>executar(CONSULTAS.' WHERE p.id=? ORDER BY a.data,a.inicio',[$p['id']])->fetchAll()];
    }
    if ($m==='PATCH' && preg_match('~^paciente/agendamentos/(\d+)$~D',$r,$partes)) {
        return alterarConsulta((int)$partes[1],$b,false);
    }

    exigir(strpos($r,'admin/')===0,404,'Rota inválida.');
    exigir(!empty($_SESSION['admin']),401,'Entre na área da clínica.');
    if ($op==='GET admin/sessao') return ['ok'=>true];
    if ($op==='GET admin/agenda') return painel();
    if ($op==='GET admin/pacientes') return executar('SELECT id,nome,telefone FROM an_pacientes ORDER BY nome,id')->fetchAll();
    if ($op==='POST admin/pacientes') return cadastrar($b);
    if ($op==='POST admin/profissionais') {
        $nome = nomeValido($b['nome'] ?? '',80);
        executar('INSERT INTO an_profissionais (nome) VALUES (?)',[$nome]);
        return ['id'=>(int)$db->lastInsertId(),'nome'=>$nome];
    }
    if ($op==='POST admin/horarios') return salvarBloco(0,$b);
    if ($op==='POST admin/agendamentos') return reservar($b,true);
    if ($m==='POST' && preg_match('~^admin/pacientes/(\d+)/codigo$~D',$r,$partes)) {
        $codigo = codigoNovo();
        $ok = executar('UPDATE an_pacientes SET codigo_hash=? WHERE id=?',[hashCodigo($codigo),$partes[1]]);
        exigir($ok->rowCount()===1,404,'Paciente não encontrado.');
        return ['codigo'=>$codigo];
    }
    if (preg_match('~^admin/(pacientes|horarios|agendamentos)/([1-9]\d*)$~D',$r,$partes)) {
        $id = (int)$partes[2];
        if ($partes[1]==='pacientes') {
            buscar('SELECT id FROM an_pacientes WHERE id=?',[$id]);
            if ($m==='PATCH') {
                [$nome,$tel] = contato($b);
                executar('UPDATE an_pacientes SET nome=?,telefone=? WHERE id=?',[$nome,$tel,$id]);
                return ['id'=>$id,'nome'=>$nome,'telefone'=>$tel];
            }
            if ($m==='DELETE') {
                $ativo = linha('SELECT id FROM an_agendamentos WHERE paciente_id=? AND horario_id IS NOT NULL
                    AND TIMESTAMP(data,inicio)>?',[$id,$agora]);
                exigir(!$ativo,409,'Cancele os atendimentos futuros antes de excluir o paciente.');
                executar('DELETE FROM an_pacientes WHERE id=?',[$id]);
                return ['ok'=>true];
            }
        }
        if ($partes[1]==='horarios') {
            if ($m==='PATCH') return salvarBloco($id,$b);
            if ($m==='DELETE') {
                $h = buscar(BLOCOS.' WHERE h.id=?',[$id]);
                exigir(futuro($h) && !$h['reserva'],409,'Somente blocos futuros sem consulta podem ser removidos.');
                executar('DELETE FROM an_horarios WHERE id=?',[$id]);
                return ['ok'=>true];
            }
        }
        if ($partes[1]==='agendamentos' && $m==='PATCH') return alterarConsulta($id,$b,true);
    }
    throw new FalhaAgenda('Operação inválida.',404);
}

try {
    exigir(session_status() === PHP_SESSION_ACTIVE, 500, 'Confira a pasta de sessões do PHP em session.save_path.');
    $config = require __DIR__.'/config.php';
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',$config['host'],$config['porta'],$config['banco']);
    $db = new PDO($dsn,$config['usuario'],$config['senha'],[
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES=>false, PDO::ATTR_STRINGIFY_FETCHES=>false
    ]);
    $metodo = $_SERVER['REQUEST_METHOD'];
    $rota = texto($_GET['rota'] ?? '');
    $dados = [];
    if ($metodo !== 'GET') {
        exigir(in_array($metodo,['POST','PATCH','DELETE'],true),405,'Método inválido.');
        exigir(($_SERVER['HTTP_X_AGENDA'] ?? '')==='1' && !empty($_SERVER['CONTENT_TYPE'])
            && strpos($_SERVER['CONTENT_TYPE'],'application/json')===0,403,'Envie o formulário pelo site.');
        $dados = json_decode(file_get_contents('php://input',false,null,0,16385),true);
        exigir(is_array($dados),400,'Dados inválidos.');
        $db->beginTransaction();
        // Serializa as escritas da clínica antes de ler a disponibilidade, inclusive entre sessões.
        buscar('SELECT id FROM an_clinica WHERE id=1 FOR UPDATE',[]);
    }
    $resposta = rota($rota,$metodo,$dados);
    if ($db->inTransaction()) $db->commit();
    if ($rota==='agendamentos' && isset($resposta['codigo'])) {
        session_regenerate_id(true);
        $_SESSION['paciente'] = $resposta['agendamento']['pacienteId'];
        $_SESSION['codigo_hash'] = hashCodigo($resposta['codigo']);
    }
    echo json_encode($resposta,JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    $status = 500;
    $mensagem = 'Confira o MySQL, a importação de simplifica_vonavega.sql e as credenciais em api/config.php.';
    if ($e instanceof FalhaAgenda) {
        $status = $e->getCode();
        $mensagem = $e->getMessage();
    } elseif ($e instanceof PDOException && ($e->errorInfo[1] ?? 0)===1062) {
        $status = 409;
        $mensagem = 'Cadastro ou horário já registrado. Confira os dados ou use seu código de acesso.';
    } else {
        error_log('Agenda: '.get_class($e).' código '.$e->getCode().' na linha '.$e->getLine());
    }
    http_response_code($status);
    echo json_encode(['erro'=>$mensagem], JSON_UNESCAPED_UNICODE);
}
