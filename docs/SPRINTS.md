# Demonstração das sprints

Siga as instruções do README e abra o endereço do site na hospedagem. As três tabelas seguem os 19 códigos dos PDFs enviados. Foram mantidos o HTML, o CSS e o JavaScript do site. A API em PHP grava os dados no MySQL ou MariaDB.

## Sprint 1 · Pacientes e horários

| Código | Entrega nesta versão | Como mostrar |
| --- | --- | --- |
| 105.1 | Cadastro e consulta de pacientes | Entre em **Área da clínica → Pacientes**. Busque por nome ou telefone. |
| 105.2 | Inclusão, edição e exclusão | Use **Novo paciente**, altere um telefone e exclua o cadastro fictício. |
| 105.3 | Cadastro no MySQL/MariaDB | Cadastre um paciente, abra a tabela pacientes no phpMyAdmin e confira a linha gravada. |
| 108.1 | Catálogo de horários disponíveis | Abra **Agendamentos** e confira as vagas da profissional. |
| 108.2 | Seleção de data e horário | Escolha a data e o horário. Confira o resumo antes de enviar. |
| 108.3 | Integração entre catálogo e reservas | Reserve uma vaga. Ela sai do catálogo e aparece nas consultas da clínica. |

## Sprint 2 · Agenda e prevenção de conflitos

| Código | Entrega nesta versão | Como mostrar |
| --- | --- | --- |
| 111.1 | Visões diária e semanal | Alterne **Dia** e **Semana** no painel. |
| 111.2 | API HTTP em PHP e atualização automática | Abra a agenda e o painel em sessões diferentes. Faça a reserva e aguarde a atualização do painel, em até cerca de oito segundos com a janela ativa. |
| 111.3 | Situação por texto e cor | Veja as etiquetas de horário disponível, bloqueado, aguardando confirmação, confirmado e cancelado. |
| 111.4 | Seletores e filtros combináveis | Combine período, situação, profissional e nome ou telefone do paciente. |
| 105.4 | Edição e reagendamento | Use **Gerenciar → Editar horário** em um bloco ou **Reagendar** em uma consulta. |
| 105.5 | Cancelamento e remoção de blocos | Cancele uma consulta. O bloco livre pode ser bloqueado ou removido. |
| 105.6 | Verificação de conflitos no PHP com transação InnoDB | Em dia útil futuro, crie um bloco das 11h10 às 11h55 e tente cadastrar outro das 11h30 às 12h para a mesma profissional. O servidor recusa a sobreposição. |

## Sprint 3 · Página de agendamentos e painel

| Código | Entrega nesta versão | Como mostrar |
| --- | --- | --- |
| 101.1 | Página de agendamentos | Clique em **Agendamentos** no menu original. |
| 101.2 | Organização do fluxo e das consultas | Mostre a escolha do horário, os dados da consulta, o comprovante, a lista de próximas consultas e o histórico. |
| 101.3 | Navegação entre áreas | Abra **Área da clínica** pelo rodapé. Repita a senha inicial definida no config.php no primeiro acesso. |
| 111.5 | Painel de visualização da agenda | Localize uma reserva, confira serviço e telefone e confirme a consulta. |
| 111.6 | Painel integrado ao MySQL/MariaDB | Atualize a página. Entre novamente no painel e consulte o dia já gravado no banco. |
| 111.7 | Filtros de agendamento | Busque uma consulta confirmada por nome e limpe os filtros para voltar a todos os horários do período. |

## Sequência curta para apresentar

1. Entre no painel da clínica e crie a senha da clínica. No rodapé, volte à **Área do paciente**.
2. Faça uma reserva com dados fictícios. Guarde o código pessoal exibido.
3. No painel, confirme o atendimento. Na área do paciente, abra **Meus agendamentos** e veja a situação. Use o código caso a página tenha sido recarregada.
4. Remarque e depois cancele a consulta. Mostre o horário liberado e o cancelamento no histórico.
5. Mostre o bloqueio de reservas sobrepostas e abra as tabelas an_horarios e an_agendamentos no phpMyAdmin. A vaga volta ao catálogo após o cancelamento e o registro da consulta continua no histórico.
