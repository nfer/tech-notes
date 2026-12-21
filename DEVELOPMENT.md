# 开发说明

## 环境准备

PATH 中需要 Node.js 22 和 pnpm 12.23.0，与 Pages CI 一致。

在仓库根目录安装 Wiki 依赖：

```bash
cd wiki
pnpm install
```

以下 Wiki 命令均在 `wiki/` 目录执行。

## 本地运行

启动 Wiki：

```bash
pnpm dev
```

默认地址为 <http://127.0.0.1:5180/tech-notes/>，端口被占用时启动失败。临时调整端口：

```bash
pnpm dev --port 5182
```

新增主题、页面配置和术语维护见 [Wiki 使用说明](wiki/docs/guide.md)。

实验步骤见 [配套实验](lab/README.md)。实验按主题组织在 `lab/<主题>/`，先读对应 Wiki，再运行代码。

文档审核默认关闭。URL 参数 `review=1` 开启，`review=0` 关闭并保留进度，`review=clear` 清空本 Wiki 所有页面的审核记录。清空后沿用当前开关状态，并从 URL 移除清空参数。鼠标移入标题、段落、表格、代码块或列表项，点击旁边的「审核通过」，整块显示浅绿色。本页目录用于章节导航。再次移入已审核块可点击「取消审核」。块内容变化后回到待审核。记录保存在当前浏览器，见[内容块审核说明](docs/wiki-review-marks.md)。

实验 README 使用统一骨架：一级标题后先写 `准备工作`，再按连续的 `实验一：...`、`实验二：...` 组织实验；每个实验包含运行命令、输出示例和结果解释。检查 JWT 实验 README：

```bash
cd wiki
pnpm check:lab-readmes
```

检查器默认扫描 `lab/jwt/*/README.md`，验证章节顺序、实验编号、命令引用和输出说明。新的实验主题完成同一骨架后，可将主题目录作为参数传给 `scripts/check-lab-readmes.mjs`；占位 README 不要求套用该骨架。

## 验证改动

文档内容按[文档写作规范](docs/writing-guidelines.md)审核，实验 README 按[配套实验编写规范](docs/lab-guidelines.md)审核。

文档改动须构建通过：

```bash
pnpm build
```

预览和构建先将 `wiki/docs/` 与参与发布的实验 README 合并到 `wiki/docs/.vitepress/generated/`，再生成页面。实验 README 必须包含 `title`、`kind` 和 `order`。缺失来源、无效元数据、重名页面及缺失页面链接均报错；开发预览监听原始文档，正文和导航变更自动更新。

构建检查 Markdown 链接的目标页面、术语定义和指向术语页的章节锚点。根目录及 `docs/` 中的 Markdown 不参与站点构建，须另行核对改动涉及的本地链接及章节锚点；外部链接及其锚点也须另行核对。链接写法见 [文档链接规范](docs/site-links.md)，来源规则见 [实验页面生成方案](docs/lab-pages.md)。

修改 Wiki 代码时，除构建外，还须运行自动测试：

```bash
pnpm test
```

`pnpm test` 使用 Node 内置测试运行器执行 `wiki/scripts/*.test.mjs`。Wiki 测试应能独立运行，无需手动启动服务；课程实验不纳入此入口。

测试修改与提交要求见 [协作、开发与提交规范](docs/development-guidelines.md#测试修改与提交)。

比较方案的原型和界面尝试按[试验性开发规则](docs/development-guidelines.md#试验性开发)执行。

## CI 与发布

[Pages 工作流](.github/workflows/pages.yml)由 `main` 分支推送或手动触发，依次安装依赖、运行 Wiki 测试、构建站点并发布到 GitHub Pages。测试或构建失败时停止发布。

构建产物位于 `wiki/docs/.vitepress/dist/`。
