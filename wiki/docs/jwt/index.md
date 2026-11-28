---
title: JWT 鉴权
order: 1
---

# JWT 鉴权

从「登录鉴权」出发，把 JWT 的结构、传输、会话语义和密钥管理一层层补齐。配套代码在仓库的 `lab/jwt/` 下，写法约定见 [使用说明](/guide)。

## 笔记

- [**三段结构**](/jwt/structure) — `header.payload.signature` 各装了什么，签名到底签了哪些字节
- [**header 与签名算法**](/jwt/header) — `alg` / `typ` / `kid`，以及算法白名单为什么必须由服务端定
- [**claims 与校验**](/jwt/claims) — claim 是什么、七个注册名、校验顺序
- [**HTTP 授权与 Bearer**](/jwt/http-auth) — `Authorization` 头、持有即授权的含义、401/403
- [**登录语义与吊销**](/jwt/login-semantics) — 多设备各自独立，登出为什么要加状态
- [**验签公钥与密钥轮换**](/jwt/verification-keys) — 公钥来源、密钥选择和更换密钥期间的验证

## 配套实验

```bash
cd lab/jwt
node structure/01-anatomy.mjs
```

## 待补主题

- 验签公钥与密钥轮换：页面与实验占位，正文和可运行脚本待补。
- JWT 字段与声明：术语区已建立入口，详细释义待补。

授权流程、CLI 登录、刷新、撤销与身份认证的阅读安排见 [OAuth 2.0](/oauth/)。
