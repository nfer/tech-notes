---
title: claims 与校验
kind: extension
order: 5
description: 观察时间、接收方、主体和令牌标识的校验结果
---

# claims 与校验

对应笔记见 [claims 与校验](/jwt/claims.html)。

## 准备工作

使用 Node.js 22 和 pnpm 12.23.0。在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

## 实验一：观察过期边界

```bash
node claims/01-exp.mjs
```

输出示例：

```text
签发后 9 秒：接受
签发后 10 秒：接受
签发后 11 秒：过期
exp 为整数且等于验证时刻：过期
```

验证方使用秒级时间。小数秒的过期值可以参与比较，实际过期结果也取决于验证方的时钟精度。这里协议库以整秒读取验证时刻。

## 实验二：观察生效边界

```bash
node claims/02-nbf.mjs
```

输出示例：

```text
签发后 9 秒：未生效
签发后 10 秒：接受
签发后 11 秒：接受
```

生效时刻到达后即可接受。示例中的其余验证条件在三个时刻均满足。

## 实验三：检查时间类型与单位

```bash
node claims/03-time-format.mjs
```

输出示例：

```text
exp="1800000120"：类型错误
exp=null：类型错误
exp={}：类型错误
误填毫秒值：基础校验通过，最长寿命规则拒绝
```

时间声明需要数字，单位为秒。误填的毫秒数仍为数字，示例额外按签发到过期的跨度限制最长寿命。

## 实验四：比较时钟容差边界

```bash
node claims/04-tolerance.mjs
```

输出示例：

```text
exp 距验证时刻 -4 秒：接受
exp 距验证时刻 -5 秒：拒绝
nbf 距验证时刻 4 秒：接受
nbf 距验证时刻 5 秒：接受
nbf 距验证时刻 6 秒：拒绝
```

容差为 5 秒。协议库对过期和生效采用各自的比较条件，生效容差的等号位置与过期不同。

## 实验五：按签发时刻限制年龄

```bash
node claims/05-max-age.mjs
```

输出示例：

```text
未设置接受期限，签发后 61 秒：接受
最大年龄 60 秒，签发后 -1 秒：拒绝
最大年龄 60 秒，签发后 60 秒：接受
最大年龄 60 秒，签发后 61 秒：拒绝
```

示例用途允许省略过期时间。启用最大年龄后，验证方用签发时刻计算令牌年龄，并拒绝来自未来的签发时刻。

## 实验六：核对接收方标识

```bash
node claims/06-audience.mjs
```

输出示例：

```text
aud="urn:notes"：接受
aud=["urn:other","urn:notes"]：接受
aud=["urn:other"]：拒绝
aud=["urn:notes",7]：拒绝
aud="urn:Notes"：拒绝
aud="urn:notes-extra"：拒绝
aud=缺失：拒绝
```

接收方标识需要完整匹配。示例额外要求数组元素均为字符串，确保混合类型的值被拒绝。

## 实验七：按签发方区分主体

```bash
node claims/07-subject.mjs
```

输出示例：

```text
主体标识：urn:alpha/member-a，交换密钥后拒绝
主体标识：urn:beta/member-a，交换密钥后拒绝
```

相同的主体值可以出现在不同签发方中。示例使用签发方和主体的组合区分两条记录，并分别绑定可信密钥。

## 实验八：令牌标识与重复使用

```bash
node claims/08-token-id.mjs
```

输出示例：

```text
第 1 次验证 jti=sample-1：接受
第 2 次验证 jti=sample-1：接受
```

标识为两次验证提供同一枚令牌的识别依据。这个验证方没有记录已使用的标识，因此两次均接受。
