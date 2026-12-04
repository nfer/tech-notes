import { runStructureScenarios, assertStructureScenarios } from './structure/scenarios.mjs';

const groups = new Map([
  ['structure', { title: '认识 JWT', run: runStructureScenarios, check: assertStructureScenarios }],
]);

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
      const protection = entry.observed.protected === null ? '未检查' : entry.observed.protected ? '通过' : '失败';
      console.log(`${entry.title}：内容保护${protection}；结果符合预期`);
    }
    console.log(`${report.length} 个场景的断言全部通过。`);
    console.log('分步操作：node structure/walkthrough.mjs issue（其余步骤见实验详解）');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
