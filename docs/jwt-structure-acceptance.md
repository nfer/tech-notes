# 认识 JWT 配套实验验收记录

认识 JWT 实验已覆盖设计要求的编码、签名输入、篡改和密钥能力场景，观察入口与自动测试通过；声明有效性和业务权限在这些场景中均标为未检查。

验收依据为 [JWT 配套实验设计与验收标准](jwt-lab-design.md)，验收日期为 2026-12-03。环境为 Node.js 22.19.0、pnpm 12.23.0，协议库版本为 6.2.19。

## 配套实验

操作入口见 [认识 JWT 实验步骤](../lab/jwt/structure/README.md)，知识入口见 [认识 JWT](../wiki/docs/jwt/structure.md#配套实验)。

### 场景覆盖

| 设计要求 | 已验证场景 |
| --- | --- |
| 不提供密钥解码 | `decode` |
| 原始编码输入与 32 字节认证码 | `authentication-code` |
| 正确与错误秘密密钥 | `correct-key`、`wrong-key` |
| 修改头部、角色与过期时刻 | `tamper-header`、`tamper-role`、`tamper-exp` |
| 修改真实认证码字节 | `tamper-signature` |
| JSON 空白与键顺序变化 | `reformat-whitespace`、`reformat-key-order` |
| 共享秘密密钥的另一持有者签发 | `shared-secret-holder` |
| 私钥签发、公钥验证与公钥签发失败 | `rsa-private-sign`、`rsa-public-sign` |

认证码由测试独立计算；数字签名由 Node.js 密码模块使用公钥独立验证。观察入口错误结果、场景缺失、跨次运行的可变状态和未实现的实验组选项也有测试。

### 命令与结果

以下实验命令在 `lab/jwt/` 执行，Wiki 构建在 `wiki/` 执行。

| 命令或检查 | 结果 |
| --- | --- |
| `node --test structure/scenarios.test.mjs`，实现前 | 0 通过、15 预期失败；场景模块不存在导致导入失败 |
| `pnpm test`，实现后 | 新增 15 项测试通过，原有 15 项请求检查通过 |
| `pnpm run observe -- structure` | 13 个场景的结果断言全部通过，退出码为零 |
| 从实现提交导出独立临时目录，执行 `pnpm install --frozen-lockfile --offline` | 安装通过，不依赖工作区已有的依赖目录 |
| 独立目录执行 `pnpm test` 与 `node observe.mjs structure --json` | 新旧测试通过，JSON 中 13 个场景均通过结果断言 |
| 四个原有结构脚本与 `verification/sessions.mjs` | 均正常执行，保留原运行入口 |
| `pnpm build` | Wiki 构建通过 |
| JWT 首页与认识 JWT 页面构建后的 HTML | 132 个本地链接及章节锚点通过 |
| 两份实验 README 的本地链接 | 全部指向已有文件 |
| `git diff --check` | 通过 |

离线安装使用已下载到本机包缓存的依赖；首次准备环境仍需按操作说明安装依赖。实验执行期间不访问外部平台，第一组无需本地服务。

### 既有预期与修改范围

原有结构脚本的内容读取、正确与错误密钥、角色及过期时刻篡改预期在统一场景中继续验证。原有 15 项请求检查未删除或改动，仍包含在测试命令中。

知识页仅增加配套实验的文件路径与运行命令，原正文、章节相对顺序和页面排序未改变。JWT 首页记录设计和认识 JWT 实验完成，其余六项待办保持未完成。其他实验组未进入实现或验收。

第一组验收未发现尚未解决的问题。其他实验组的声明校验、业务授权、密钥来源及轮换结果不计入本记录。
