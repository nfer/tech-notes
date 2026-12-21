---
title: JWT
order: 1
---

# JWT

JWT 用于表达一组声明，签名或消息认证可以保护声明不被篡改；令牌是否可接受、请求是否有权限，仍取决于验证规则与业务策略。

## 主线笔记

1. [认识 JWT](/jwt/structure.html) — 三段编码、JSON 文本变化与 HS256 认证码。
2. [签发与验证](/jwt/verification.html) — 签发依据、可信算法与密钥。
3. [声明校验](/jwt/claims.html) — 签发方、主体、接收方、有效时间与必填声明。
4. [使用边界](/jwt/usage-boundaries.html) — 操作权限、声明快照与吊销生效条件。

## 协议接入

- [按协议检查头部参数](/jwt/header.html) — 特定协议要求的令牌类型、算法和密钥来源参数。

## 扩展知识

- [身份令牌与访问令牌](/jwt/token-uses.html) — 登录与资源访问中两种凭证的接收方和用途。

## 进阶专题

- [JWE 紧凑格式的五段](/jwt/jwe.html) — 加密令牌的封装与解密。
- [验签公钥的缓存与轮换](/jwt/verification-keys.html) — 密钥更新、正常轮换与泄露后的紧急停用。

## 配套实验与术语

- [JWT 配套实验](/jwt/lab/)
- [认证与令牌术语](/glossary/auth.html)
- [JWT 字段与声明](/glossary/jwt.html)
