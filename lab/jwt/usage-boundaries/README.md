---
title: 使用边界
kind: extension
order: 3
description: 观察有效令牌、业务权限与验证状态的关系
---

# 使用边界

对应笔记见 [使用边界](/jwt/usage-boundaries.html)。

## 准备工作

使用 Node.js 22 和 pnpm 12.23.0。在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

## 实验一：比较令牌与资源权限

```bash
node usage-boundaries/01-permissions.mjs
```

输出示例：

```text
读取 member-a 的资料：令牌有效，操作允许
修改 member-a 的资料：令牌有效，操作拒绝
读取 member-b 的资料：令牌有效，操作拒绝
```

三次操作都使用同一枚有效令牌。示例的授权规则只允许成员读取自己的资料。

## 实验二：对比声明与当前角色

```bash
node usage-boundaries/02-role-snapshot.mjs
```

输出示例：

```text
按令牌角色授权：允许
按旧缓存授权：允许
按当前角色授权：拒绝
刷新缓存后授权：拒绝
```

同一枚令牌持续携带签发时的角色。业务读取当前记录时立即看到降权，读取缓存时要等状态更新。

## 实验三：验证两个凭证副本

```bash
node usage-boundaries/03-copies.mjs
```

输出示例：

```text
调用者 A 提交副本：接受，主体为 member-a
调用者 B 提交副本：接受，主体为 member-a
A 删除本地副本后，B 提交副本：接受
```

验证方采用直接出示令牌的用法。删除本地副本没有改变另一份副本或验证方的状态。

## 实验四：短期新令牌与旧令牌

```bash
node usage-boundaries/04-expiration.mjs
```

输出示例：

```text
旧令牌：接受，距离过期 120 秒
新令牌：接受，距离过期 30 秒
验证时刻推进 120 秒，旧令牌：过期
```

旧令牌的过期时刻由它自己的声明决定。签发一枚寿命更短的令牌后，两枚令牌各自按声明判断。

## 实验五：按令牌标识吊销

```bash
node usage-boundaries/05-revocation.mjs
```

输出示例：

```text
关闭名单，令牌 a：接受
关闭名单，令牌 b：接受
启用名单，令牌 a：拒绝
启用名单，令牌 b：接受
```

名单检查发生在验签和声明校验之后。启用检查时，只有标识已加入名单的那枚令牌被拒绝。

## 实验六：按主体更新凭证版本

```bash
node usage-boundaries/06-version.mjs
```

输出示例：

```text
旧缓存中的 a1：接受
刷新状态后的 a1：拒绝
刷新状态后的 a2：拒绝
刷新状态后的 b1：接受
刷新状态后的 a3：接受
```

版本检查按主体查询状态。更新 A 的版本会影响 A 的旧令牌，状态仍停留在旧版本的服务要等刷新才会看到变化。
