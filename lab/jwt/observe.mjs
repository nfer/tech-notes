import { runStructureScenarios, assertStructureScenarios } from './structure/scenarios.mjs';

const groups = new Map([
  ['structure', { title: '认识 JWT', run: runStructureScenarios, check: assertStructureScenarios }],
]);

function status(value) {
  if (value === null) return '未检查';
  return value ? '通过' : '失败';
}

try {
  // pnpm 的参数分隔符可以原样转交给脚本。
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const [name, format] = args;
  const group = groups.get(name);
  if (!group || args.length > 2 || (format !== undefined && format !== '--json')) {
    throw new Error('用法：pnpm run observe -- structure [--json]；当前可运行组：structure');
  }
  const scenes = await group.run();
  group.check(scenes);
  const report = scenes.map(({ id, title, change, policy, observed }) => ({
    id, title, change, policy, observed, assertionPassed: true,
  }));
  if (format === '--json') {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(group.title);
    for (const entry of report) {
      console.log(`\n[${entry.id}] ${entry.title}`);
      console.log(`操作：${entry.change}`);
      console.log(`约定：${entry.policy}`);
      console.log(`解码：${status(entry.observed.decoded)}；内容保护：${status(entry.observed.protected)}；令牌接受：${status(entry.observed.accepted)}；操作授权：${status(entry.observed.allowed)}`);
      const { decoded, protected: protection, accepted, allowed, ...details } = entry.observed;
      if (Object.keys(details).length) console.log('实际观察：', JSON.stringify(details, null, 2));
      console.log('断言：通过');
    }
    console.log(`\n${report.length} 个场景的断言全部通过。`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
