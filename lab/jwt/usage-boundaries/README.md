---
title: 使用边界
kind: lab
order: 4
description: 观察有效令牌、业务权限与验证状态的关系
---

# 使用边界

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
令牌有效，主体 member-a，读取 member-a 的资料：允许
令牌有效，主体 member-a，修改 member-a 的资料：拒绝
令牌有效，主体 member-a，读取 member-b 的资料：拒绝
```

三次请求使用同一枚有效令牌，主体都是 `member-a`。服务只允许成员读取自己的资料。

```js
// 规则：成员只能读取自己的资料
function canAccess(payload, owner, operation) {
  return payload.sub === owner && operation === 'read'
}
```

第一行满足两个条件：主体与资料所有者相同，动作是读取。第二行只把动作改为修改，第三行只把所有者改为 `member-b`，所以这两次请求都被授权规则拒绝。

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

成员从 `admin` 降为 `user` 后，令牌和旧缓存仍记录 `admin`，按这两份数据判断都会放行。直接查成员记录会立即拒绝。刷新缓存后，按缓存判断也会拒绝，因为读到的角色已变为 `user`。

## 实验三：验证两个凭证副本

```bash
node usage-boundaries/03-copies.mjs
```

输出示例：

```text
调用者 A 提交副本：接受，主体为 member-a
调用者 B 提交副本：接受，主体为 member-a
两份副本内容相同：验证方无法区分提交者
A 删除本地副本后，B 提交副本：接受
```

两个调用者提交相同的 Bearer 令牌，验证方读到的主体都是 `member-a`。A 删除本地副本后，B 持有的令牌和验证方的状态都没有改变，所以最后一次验证仍通过。

## 实验四：签发短期令牌后验证旧令牌

```bash
node usage-boundaries/04-expiration.mjs
```

输出示例：

```text
长寿命令牌：接受，距离过期 120 秒
短寿命令牌：接受，距离过期 30 秒
验证时刻推进 30 秒，短寿命令牌：过期，长寿命令牌：接受
验证时刻推进 120 秒，长寿命令牌：过期
```

两枚令牌同时签发，`exp` 分别设在 30 秒和 120 秒后。签发后第 30 秒只有短寿命令牌过期，第 120 秒长寿命令牌也过期。签发短期令牌后，原有长寿命令牌仍可使用，直到它自己的过期时刻。

## 实验五：按令牌标识吊销

```bash
node usage-boundaries/05-revocation.mjs
```

输出示例：

```text
关闭名单，令牌 a：接受
关闭名单，令牌 b：接受
启用名单，令牌 a：名单拒绝
启用名单，令牌 b：接受
启用名单，签名被改坏的令牌 a：验签失败，拒绝
```

名单中只有标识 a。关闭名单检查时两枚令牌都被接受；启用后，签名有效的 a 被名单拒绝，b 仍被接受。最后一行保持 a 的标识，只改变签名，验证方在查名单之前就因验签失败而拒绝它。

## 实验六：按主体更新凭证版本

```bash
node usage-boundaries/06-version.mjs
```

输出示例：

```text
旧缓存（member-a 版本 1）：a1 携带版本 1，接受
刷新状态后（member-a 版本 2）：a1 携带版本 1，拒绝
刷新状态后（member-a 版本 2）：a2 携带版本 1，拒绝
刷新状态后（member-b 版本 1）：b1 携带版本 1，接受
刷新状态后（member-a 版本 2）：a3 携带版本 2，接受
```

服务为每个主体分别维护凭证版本。成员 `member-a` 从版本 1 更新到 2 后，旧缓存仍接受 a1；刷新后，携带版本 1 的 a1、a2 都被拒绝，版本 2 的 a3 可以使用。`member-b` 的版本没有变化，b1 仍有效。
