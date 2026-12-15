---
title: OAuth 2.0
order: 2
---

# OAuth 2.0

OAuth 2.0 规定应用怎样取得并使用资源访问许可；JWT 是可选的令牌格式，OIDC 补充用户身份认证。

## 主线笔记

1. [认证确认身份，授权决定访问许可](/oauth/overview.html) — 授权角色与令牌用途
2. [授权码兑换令牌，PKCE 绑定授权与兑换](/oauth/authorization-code.html) — 授权码、回调与兑换证明
3. [令牌有效与业务权限是两个判断](/oauth/resource-access.html) — 令牌验证、权限与拒绝响应
4. [CLI 可以借助浏览器完成授权](/oauth/cli-login.html) — 设备授权与本机回调
5. [刷新令牌轮换需要协调并发刷新](/oauth/refresh-rotation.html) — 轮换、并发与失败恢复
6. [本地凭证按身份与目标环境隔离](/oauth/local-credentials.html) — 存储保护与账号隔离
7. [退出登录不等于所有访问令牌立即失效](/oauth/revocation-logout.html) — 本地退出、撤销与失效范围
8. [机器身份使用分配给应用的权限](/oauth/machine-identity.html) — 客户端凭证与机器权限
9. [代表用户执行需要可验证的用户授权](/oauth/user-delegation.html) — 用户委托与令牌交换
10. [凭证来源必须与执行身份一致](/oauth/credential-injection.html) — 来源优先级与非交互执行
11. [共用签发方不代表凭证可以跨平台使用](/oauth/resource-isolation.html) — 目标资源、环境与权限隔离
12. [统一登录需要身份认证结果与应用会话](/oauth/oidc.html) — 身份令牌与应用会话

## 配套实验

实验入口为 `lab/oauth/README.md`。先阅读对应笔记，再按实验说明执行。

## 待补主题

- 资源访问、刷新令牌轮换、退出登录与撤销三篇笔记已补齐正文；其他九篇仍为占位，流程、边界、常见误区和自测待补。
- 十一个实验目录均为占位：已记录验证目标，尚无可运行脚本。认识 OAuth 的笔记复用后续流程实验。
- 实验仅使用独立的虚构用户、应用、服务与凭证。
