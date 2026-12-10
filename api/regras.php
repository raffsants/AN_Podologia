<?php
declare(strict_types=1);

const SERVICOS = ['Avaliação podológica', 'Unhas encravadas', 'Podogeriatria', 'Fissuras',
                  'Verrugas plantares', 'Órteses para unhas', 'Podopediatria'];
const CONSULTAS = "SELECT a.id, a.horario_id AS horarioId, a.paciente_id AS pacienteId,
    p.nome AS paciente, p.telefone, a.profissional_id AS profissionalId, pr.nome AS profissional,
    a.data, LEFT(a.inicio,5) AS inicio, LEFT(a.fim,5) AS fim, a.servico, a.status
    FROM an_agendamentos a JOIN an_pacientes p ON p.id=a.paciente_id
    JOIN an_profissionais pr ON pr.id=a.profissional_id";
const BLOCOS = "SELECT h.id, h.profissional_id AS profissionalId, pr.nome AS profissional,
    h.data, LEFT(h.inicio,5) AS inicio, LEFT(h.fim,5) AS fim, h.bloqueado, a.id AS reserva
    FROM an_horarios h JOIN an_profissionais pr ON pr.id=h.profissional_id
    LEFT JOIN an_agendamentos a ON a.horario_id=h.id";

class FalhaAgenda extends RuntimeException {}

function exigir($condicao, int $status, string $mensagem): void {
    if (!$condicao) throw new FalhaAgenda($mensagem, $status);
}

function executar(string $sql, array $valores=[]): PDOStatement {
    global $db;
    $stmt = $db->prepare($sql);
    $stmt->execute($valores);
    return $stmt;
}

function linha(string $sql, array $valores=[]) {
    return executar($sql, $valores)->fetch();
}

function buscar(string $sql, array $args): array {
    $registro = linha($sql, $args);
    exigir($registro, 404, 'Registro não encontrado. Atualize a agenda.');
    return $registro;
}

function texto($valor): string {
    return is_string($valor) ? trim(preg_replace('/\s+/u', ' ', $valor)) : '';
}

function nomeValido($valor, int $max): string {
    $nome = texto($valor);
    $tamanho = preg_match_all('/./u', $nome);
    exigir($tamanho >= 2 && $tamanho <= $max, 400, "Informe um nome de 2 a $max caracteres.");
    return $nome;
}

function contato(array $b): array {
    $nome = nomeValido($b['nome'] ?? '', 100);
    $bruto = texto($b['telefone'] ?? '');
    $tel = preg_replace('/\D/', '', $bruto);
    if (preg_match('/^55\d{10,11}$/D', $tel)) $tel = substr($tel, 2);
    exigir(preg_match('/^[0-9 +()\-]+$/D', $bruto) && preg_match('/^[1-9]\d{9,10}$/D', $tel),
        400, 'Informe um telefone com DDD e 10 ou 11 dígitos.');
    return [$nome, $tel];
}

function codigoNovo(): string {
    return implode('-', str_split(strtoupper(bin2hex(random_bytes(10))), 4));
}

function hashCodigo(string $codigo): string {
    return hash('sha256', strtoupper(preg_replace('/[\s-]/', '', $codigo)));
}

function cadastrar(array $b): array {
    global $db;
    [$nome, $tel] = contato($b);
    $codigo = codigoNovo();
    executar('INSERT INTO an_pacientes (nome,telefone,codigo_hash) VALUES (?,?,?)', [$nome, $tel, hashCodigo($codigo)]);
    return ['id'=>(int)$db->lastInsertId(), 'nome'=>$nome, 'telefone'=>$tel, 'codigo'=>$codigo];
}

function pacienteAtual(bool $obrigatorio=true) {
    $p = null;
    if (isset($_SESSION['paciente'])) {
        $p = linha('SELECT id,nome,telefone FROM an_pacientes WHERE id=? AND codigo_hash=?',
            [$_SESSION['paciente'], $_SESSION['codigo_hash']]);
        if (!$p) unset($_SESSION['paciente'], $_SESSION['codigo_hash']);
    }
    exigir($p || !$obrigatorio, 401, 'Entre com o código de acesso do paciente.');
    return $p;
}

function validarData($data): void {
    exigir(is_string($data) && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/D', $data, $m)
        && checkdate((int)$m[2], (int)$m[3], (int)$m[1]) && (int)$m[1] >= 1000, 400, 'Data inválida.');
}

function periodo(): array {
    $de = $_GET['de'] ?? '';
    $ate = $_GET['ate'] ?? '';
    validarData($de);
    validarData($ate);
    exigir($de <= $ate && strtotime($ate) <= strtotime("$de +30 days"), 400, 'Selecione até 31 dias.');
    return [$de, $ate];
}

function futuro(array $h): bool {
    return $h['data'].' '.$h['inicio'] > date('Y-m-d H:i');
}

function validarBloco(array $h, int $id): void {
    validarData($h['data']);
    foreach (['inicio','fim'] as $k) {
        exigir(is_string($h[$k]) && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D', $h[$k]), 400, 'Horário inválido.');
    }
    $dia = (int)date('N', strtotime($h['data']));
    exigir($dia <= 6 && $h['inicio'] >= '08:00' && $h['fim'] > $h['inicio']
        && $h['fim'] <= ($dia === 6 ? '14:00' : '18:00'), 400, 'Confira o intervalo e o expediente da clínica.');
    exigir(futuro($h), 400, 'Escolha um horário futuro.');
    buscar('SELECT id FROM an_profissionais WHERE id=?', [$h['profissionalId']]);
    $choque = linha('SELECT id FROM an_horarios WHERE profissional_id=? AND data=? AND inicio<? AND fim>? AND id<>?',
        [$h['profissionalId'], $h['data'], $h['fim'], $h['inicio'], $id]);
    exigir(!$choque, 409, 'Esse intervalo coincide com outro horário da profissional.');
}

function pacienteLivre(int $paciente, array $h, int $ignorar=0): void {
    $choque = linha('SELECT id FROM an_agendamentos WHERE paciente_id=? AND horario_id IS NOT NULL
        AND data=? AND inicio<? AND fim>? AND id<>?', [$paciente,$h['data'],$h['fim'],$h['inicio'],$ignorar]);
    exigir(!$choque, 409, 'O paciente já tem uma consulta nesse intervalo.');
}

function salvarBloco(int $id, array $b): array {
    global $db;
    $atual = $id ? buscar(BLOCOS.' WHERE h.id=?', [$id]) : [];
    $reserva = (int)($atual['reserva'] ?? 0);
    if ($id) exigir(futuro($atual), 409, 'Este horário já passou.');
    if (isset($b['consultaEsperada'])) {
        exigir($reserva === (int)$b['consultaEsperada'], 409, 'A ocupação mudou. Confira a agenda.');
    }
    $h = $b + $atual + ['profissionalId'=>0,'data'=>'','inicio'=>'','fim'=>'','bloqueado'=>0];
    exigir(in_array($h['bloqueado'], [0,1,true,false], true), 400, 'Situação inválida.');
    exigir(!$reserva || !$h['bloqueado'], 409, 'Reagende ou cancele a consulta antes de bloquear.');
    validarBloco($h, $id);
    $args = [(int)$h['profissionalId'],$h['data'],$h['inicio'],$h['fim']];
    if ($reserva) {
        $a = buscar('SELECT paciente_id FROM an_agendamentos WHERE id=?', [$reserva]);
        pacienteLivre((int)$a['paciente_id'], $h, $reserva);
        executar('UPDATE an_agendamentos SET profissional_id=?,data=?,inicio=?,fim=? WHERE id=?', array_merge($args, [$reserva]));
    }
    $args[] = (int)$h['bloqueado'];
    if ($id) {
        $args[] = $id;
        executar('UPDATE an_horarios SET profissional_id=?,data=?,inicio=?,fim=?,bloqueado=? WHERE id=?', $args);
    } else {
        executar('INSERT INTO an_horarios (profissional_id,data,inicio,fim,bloqueado) VALUES (?,?,?,?,?)', $args);
        $id = (int)$db->lastInsertId();
    }
    return buscar(BLOCOS.' WHERE h.id=?', [$id]);
}

function vaga(array $b): array {
    $h = buscar(BLOCOS.' WHERE h.id=?', [(int)($b['horarioId'] ?? 0)]);
    exigir(!$h['bloqueado'] && !$h['reserva'] && futuro($h), 409, 'O horário já está indisponível. Escolha outro.');
    if (isset($b['horarioEsperado'])) {
        foreach (['data','inicio','fim','profissionalId'] as $k) {
            exigir((string)($b['horarioEsperado'][$k] ?? '') === (string)$h[$k], 409, 'O horário mudou. Confira a nova disponibilidade.');
        }
    }
    return $h;
}

function reservar(array $b, bool $pelaClinica): array {
    global $db;
    $h = vaga($b);
    exigir(in_array($b['servico'] ?? '', SERVICOS, true), 400, 'Escolha um serviço da lista.');
    $p = $pelaClinica ? buscar('SELECT id FROM an_pacientes WHERE id=?', [(int)($b['pacienteId'] ?? 0)]) : pacienteAtual(false);
    if (!$p) $p = cadastrar($b);
    pacienteLivre((int)$p['id'], $h);
    executar("INSERT INTO an_agendamentos (horario_id,paciente_id,profissional_id,data,inicio,fim,servico,status)
        VALUES (?,?,?,?,?,?,?,'pendente')", [$h['id'],$p['id'],$h['profissionalId'],$h['data'],$h['inicio'],$h['fim'],$b['servico']]);
    $ret = ['agendamento'=>buscar(CONSULTAS.' WHERE a.id=?', [$db->lastInsertId()])];
    if (isset($p['codigo'])) $ret['codigo'] = $p['codigo'];
    return $ret;
}

function alterarConsulta(int $id, array $b, bool $admin): array {
    $a = buscar(CONSULTAS.' WHERE a.id=?', [$id]);
    if (!$admin) exigir($a['pacienteId'] == pacienteAtual()['id'], 404, 'Consulta não encontrada.');
    exigir($a['status'] !== 'cancelado' && futuro($a), 409, 'Somente consultas futuras e ativas podem ser alteradas.');
    $acao = $b['acao'] ?? '';
    if ($acao === 'cancelar') {
        executar("UPDATE an_agendamentos SET status='cancelado', horario_id=NULL WHERE id=?", [$id]);
    } elseif ($acao === 'confirmar' && $admin) {
        executar("UPDATE an_agendamentos SET status='confirmado' WHERE id=?", [$id]);
    } elseif ($acao === 'remarcar') {
        $h = vaga($b);
        pacienteLivre((int)$a['pacienteId'], $h, $id);
        executar('UPDATE an_agendamentos SET horario_id=?,profissional_id=?,data=?,inicio=?,fim=?,status=? WHERE id=?',
            [$h['id'],$h['profissionalId'],$h['data'],$h['inicio'],$h['fim'],$admin ? $a['status'] : 'pendente',$id]);
    } else {
        throw new FalhaAgenda('Ação inválida.', 400);
    }
    return buscar(CONSULTAS.' WHERE a.id=?', [$id]);
}
