#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const usage = `Mise à jour de Chez Nours

  node scripts/update.mjs staging|prod|all --host utilisateur@serveur [--jump utilisateur@bastion[:port]] [--sha COMMIT] [--dry-run]

Le serveur peut aussi être défini par CHEZ_NOURS_DEPLOY_HOST (alias SSH accepté).
Le bastion SSH peut aussi être défini par CHEZ_NOURS_DEPLOY_JUMP_HOST.
Sans --sha, utilise le dernier commit de main, après vérification de sa validation GitHub.
Pour prod, le même commit doit déjà être présent et sain sur staging.
--dry-run affiche la commande sans se connecter ni modifier les serveurs.
Le contrôleur doit être installé sur le serveur ; sudo sans mot de passe est requis.
`;

export function updateCommand(args, env = process.env) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) return { help: usage };
  const [target, ...flags] = args;
  const environment = new Map([
    ['staging', 'staging'], ['prod', 'production'], ['production', 'production'], ['all', 'all'],
  ]).get(target);
  if (!environment) throw new Error(usage);
  let host = env.CHEZ_NOURS_DEPLOY_HOST;
  let jump = env.CHEZ_NOURS_DEPLOY_JUMP_HOST || undefined;
  let sha;
  let dryRun = false;
  const seen = new Set();
  for (let index = 0; index < flags.length; index++) {
    const flag = flags[index];
    if (seen.has(flag)) throw new Error(`Option répétée : ${flag}`);
    seen.add(flag);
    if (flag === '--dry-run') dryRun = true;
    else if (['--host', '--jump', '--sha'].includes(flag) && flags[index + 1] && !flags[index + 1].startsWith('-')) {
      const value = flags[++index];
      if (flag === '--host') host = value;
      else if (flag === '--jump') jump = value;
      else sha = value;
    } else throw new Error(`Option inconnue ou valeur manquante : ${flag}\n${usage}`);
  }
  // SSH executes the remote command through a shell: only allow fixed tokens.
  if (!host || !/^(?:[a-zA-Z0-9_][a-zA-Z0-9_.-]*@)?[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(host)) {
    throw new Error('Indique un hôte SSH valide avec --host ou CHEZ_NOURS_DEPLOY_HOST.');
  }
  if (jump !== undefined) {
    const match = /^(?:[a-zA-Z0-9_][a-zA-Z0-9_.-]*@)?([a-zA-Z0-9_][a-zA-Z0-9_.-]*)(?::([0-9]{1,5}))?$/.exec(jump);
    if (!match || (match[2] && (Number(match[2]) < 1 || Number(match[2]) > 65535))) {
      throw new Error('Bastion SSH invalide : utiliser utilisateur@hôte[:port].');
    }
  }
  if (sha !== undefined && !/^[a-f0-9]{40}$/.test(sha)) throw new Error('--sha attend un commit complet de 40 caractères hexadécimaux.');
  const remote = ['sudo', '-n', '/opt/chez-nours/node/bin/node',
    '/usr/local/lib/chez-nours-deploy/controller.mjs', '--environment', environment];
  if (sha) remote.push('--sha', sha);
  const argsSSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15'];
  if (jump) argsSSH.push('-J', jump);
  return { dryRun, args: [...argsSSH, '--', host, remote.join(' ')] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const command = updateCommand(process.argv.slice(2));
    if (command.help) console.log(command.help);
    else if (command.dryRun) console.log(['ssh', ...command.args.map(arg => `'${arg}'`)].join(' '));
    else {
      const result = spawnSync('ssh', command.args, { stdio: 'inherit' });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
