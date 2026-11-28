---
title: JWT 鉴权
order: 1
---

# JWT 鉴权

从「登录鉴权」出发，把 JWT 的结构、传输、会话语义和密钥管理一层层补齐。配套代码在仓库的 `lab/jwt/` 下，写法约定见 [使用说明](/guide)。

## 主线笔记

- [**三段结构**](/jwt/structure) — 声明、编码与签名
- [**HTTP 授权与 Bearer**](/jwt/http-auth) — 请求携带凭证及认证失败与权限不足的区别
- [**登录语义与吊销**](/jwt/login-semantics) — 独立令牌、退出范围与业务会话策略

## 扩展知识

- [**header 与签名算法**](/jwt/header) — 头部参数、算法限制与密钥选择
- [**claims 与校验**](/jwt/claims) — 声明语义、时间与接收方校验
- [**验签公钥与密钥轮换**](/jwt/verification-keys) — 可信公钥来源与新旧密钥的验证窗口

## 术语查阅

- [JWT 字段与声明](/glossary/jwt) — JOSE Header 与声明集合的通用定义

## 配套实验

```bash
cd lab/jwt
node structure/01-anatomy.mjs
```

## 待补主题

- 验签公钥与密钥轮换：页面与实验占位，正文和可运行脚本待补。
- JWT 字段与声明：术语区已建立入口，详细释义待补。

授权流程、CLI 登录、刷新、撤销与身份认证的阅读安排见 [OAuth 2.0](/oauth/)。
