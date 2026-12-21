# 研语

技术原理、实践与思考。概念、结论和常见误区记在 Wiki 中，配套实验集中在 `lab/`，按主题组织。

## 阅读入口

- [Wiki](wiki/docs/index.md)：按主题查阅概念、结论和常见误区。
- [OAuth 2.0](wiki/docs/oauth/index.md)：授权流程、CLI 登录、凭证管理与云端调用的阅读安排。
- [配套实验](lab/README.md)：按 Wiki 主题查找实验步骤与代码。
- [Wiki 使用说明](wiki/docs/guide.md)：新增主题、页面配置和术语维护。

## 运行实验

实验使用 Node.js，在仓库根目录执行：

```bash
cd lab/jwt
node structure/01-anatomy.mjs
```

## 本地运行与维护

环境准备、Wiki 启动、测试构建和 CI 发布见 [开发说明](DEVELOPMENT.md)。任务入口见 [AGENTS.md](AGENTS.md)，协作、开发与提交细则见 [协作、开发与提交规范](docs/development-guidelines.md)，文档写作细则见 [文档写作规范](docs/writing-guidelines.md)。
