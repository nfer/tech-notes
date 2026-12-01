# OAuth 2.0 配套实验

先读 [OAuth 2.0](../../wiki/docs/oauth/index.md)，阅读顺序以 Wiki 主题首页为准。实验样例使用独立虚构的用户、应用、服务和凭证。

## 实验入口

| 实验内容 | Wiki 文档 | 操作说明 |
| --- | --- | --- |
| 授权码、回调与兑换证明 | [授权码兑换令牌，PKCE 绑定授权与兑换](../../wiki/docs/oauth/authorization-code.md) | [实验占位](authorization-code/README.md) |
| 令牌验证、权限与拒绝响应 | [令牌有效与业务权限是两个判断](../../wiki/docs/oauth/resource-access.md) | [实验占位](resource-access/README.md) |
| 设备授权与本机回调 | [CLI 可以借助浏览器完成授权](../../wiki/docs/oauth/cli-login.md) | [实验占位](device-authorization/README.md) |
| 轮换、并发与失败恢复 | [刷新令牌轮换需要协调并发刷新](../../wiki/docs/oauth/refresh-rotation.md) | [实验占位](refresh-rotation/README.md) |
| 存储保护与账号隔离 | [本地凭证按身份与目标环境隔离](../../wiki/docs/oauth/local-credentials.md) | [实验占位](credential-storage/README.md) |
| 本地退出、撤销与失效范围 | [退出登录不等于所有访问令牌立即失效](../../wiki/docs/oauth/revocation-logout.md) | [实验占位](revocation/README.md) |
| 客户端凭证与机器权限 | [机器身份使用分配给应用的权限](../../wiki/docs/oauth/machine-identity.md) | [实验占位](client-credentials/README.md) |
| 用户委托与令牌交换 | [代表用户执行需要可验证的用户授权](../../wiki/docs/oauth/user-delegation.md) | [实验占位](user-delegation/README.md) |
| 来源优先级与非交互执行 | [凭证来源必须与执行身份一致](../../wiki/docs/oauth/credential-injection.md) | [实验占位](credential-injection/README.md) |
| 目标资源、环境与权限隔离 | [共用签发方不代表凭证可以跨平台使用](../../wiki/docs/oauth/resource-isolation.md) | [实验占位](resource-isolation/README.md) |
| 身份令牌与应用会话 | [统一登录需要身份认证结果与应用会话](../../wiki/docs/oauth/oidc.md) | [实验占位](oidc/README.md) |

## 实验状态

所有实验目录均为占位，仅有文档入口和验证目标，尚无可运行脚本。

## 共用代码

[共用代码目录](lib/README.md)供各实验共享实现。
