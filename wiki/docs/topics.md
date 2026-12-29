---
title: 主题总览
description: 按主题浏览技术笔记与阅读入口
---

# 主题总览

## JWT

JWT 是表达一组声明的令牌格式。笔记讨论声明的组织、内容保护、签发与验证，以及令牌在业务中的使用边界。

- [JWT 主题与笔记目录](/jwt/)
- [认识 JWT](/jwt/structure.html) — 声明格式与签名保护
- [签发与验证](/jwt/verification.html) — 可信密钥、算法与声明的验证条件
- [声明校验](/jwt/claims.html) — 核对身份、接收方和时间条件
- [使用边界](/jwt/usage-boundaries.html) — 声明快照、请求权限与令牌失效

## OAuth 2.0

OAuth 2.0 是应用取得资源访问许可的协议，访问令牌可以采用 JWT 或其他格式。已有完整笔记讨论资源访问、刷新令牌轮换和退出撤销；其他章节的待补内容记录在主题首页。

- [OAuth 2.0 主题与笔记目录](/oauth/)
- [令牌有效与业务权限是两个判断](/oauth/resource-access.html) — 令牌验证与操作权限
- [刷新令牌轮换需要协调并发刷新](/oauth/refresh-rotation.html) — 轮换、并发与失败恢复
- [退出登录不等于所有访问令牌立即失效](/oauth/revocation-logout.html) — 本地退出、撤销与失效范围

## 术语查阅

[术语说明](/glossary/)按领域汇集认证、令牌与 Web 安全的定义，解释相近概念的区别。
