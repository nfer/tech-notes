---
title: 认识 JWT 实验
kind: extension
order: 7
description: 从生成令牌开始，逐步解码、验签和篡改，对照代码与实际输出
---

# 认识 JWT 实验

解码可以读取声明，验签可以发现受到保护的内容是否改变；生成匹配的认证码或数字签名，需要相应的密钥。

格式与内容保护的概念见 [认识 JWT](/jwt/structure)。

## 配套实验

### 开始前

使用 Node.js 22 和 pnpm 12.23.0。在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

六个步骤的代码都在 `lab/jwt/structure/walkthrough.mjs`。各命令独立运行，以同一份声明为起点，每次生成自己的实验密钥；原始令牌与修改后的令牌在同一次运行中对照。

输出中的随机认证码可能不同，声明内容、字节长度和验证结果应与示例对应。

实验只观察解码与签名或认证码匹配，不执行过期、接收方或业务权限检查。时间声明使用固定数值，不与当前时间比较。

### 1. 生成一枚令牌

样例声明中的 `sub` 标识虚构主体，`role` 表示普通成员角色，`iat` 和 `exp` 分别记录签发时刻与过期时刻。字段含义见 [claims 与校验](/jwt/claims)。

生成过程采用 HS256，即使用共享秘密密钥计算 HMAC-SHA256 认证码。`claims` 是样例声明，`secret` 是脚本生成的 32 字节秘密密钥；`encode` 把输入字节转换成 Base64url 文本：

```js
const header = { alg: 'HS256', typ: 'JWT' };
const signingInput = `${encode(JSON.stringify(header))}.${encode(JSON.stringify(claims))}`;
const signature = createHmac('sha256', secret).update(signingInput).digest('base64url');
const token = `${signingInput}.${signature}`;
```

头部与声明先各自编码，用点号连接成为签名输入；认证码计算结果再作为第三段拼到末尾。执行：

```bash
node structure/walkthrough.mjs issue
```

输出的前两行为：

```text
头部：{"alg":"HS256","typ":"JWT"}
声明：{"sub":"member-a","role":"user","iat":1800000000,"exp":1800000120}
```

第三行是完整令牌，三段用两个点号连接。头部中的 `alg` 指定算法，`typ` 描述令牌类型；它们在验证中的作用见 [header 与签名算法](/jwt/header)。

样例中的普通成员角色是修改前的对照值，生成令牌后仍保留在原始声明中。

### 2. 拆开令牌读取内容

把三段分别取出，将前两段从 Base64url 还原为文本并解析 JSON：

```js
const parts = token.split('.');
const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
const signatureBytes = Buffer.from(parts[2], 'base64url').length;
```

这段操作不使用秘密密钥。执行：

```bash
node structure/walkthrough.mjs decode
```

前三行打印三段的编码。后三行是：

```text
解码后头部：{"alg":"HS256","typ":"JWT"}
解码后声明：{"sub":"member-a","role":"user","iat":1800000000,"exp":1800000120}
认证码字节数：32
```

头部和角色都能直接读取，因为编码没有隐藏内容。第三段解码后是 32 字节认证码，不是另一份声明 JSON；32 表示字节数，不是编码字符串的字符数。

解码成功只说明内容能够读取。尚未核验认证码，不能据此接受声明中的身份或权限。

### 3. 对原令牌验签

验签使用协议库核验内容与密钥的匹配关系。核心检查为：

```js
export async function checkSignature(token, key, algorithm = 'HS256') {
  try {
    await compactVerify(token, key, { algorithms: [algorithm] });
    return true;
  } catch (error) {
    if (error instanceof errors.JOSEError) return false;
    throw error;
  }
}
```

算法允许范围由验证方指定。只有签名或认证码验证通过才返回 `true`；预期的验证错误返回 `false`，其他程序错误继续抛出。

样例先使用正确秘密密钥，再只改变验证密钥的一个字节。两次使用同一枚令牌：

```bash
node structure/walkthrough.mjs verify
```

预期输出：

```text
正确密钥验签：通过
错误密钥验签：失败
```

正确密钥可以核验第三段，错误密钥不能得到匹配结果。“错误密钥验签：失败”是这项对照的预期，不表示脚本执行出错。

这个结果不证明令牌未过期或操作被授权。完整验证条件见 [签发与验证](/jwt/verification)。

### 4. 修改角色，再次验签

保持头部与原认证码不变，把载荷中的角色从 `user` 改成 `admin`，再编码载荷：

```js
const [header, payload, signature] = example.token.split('.');
const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
claims.role = 'admin';
const changedToken = `${header}.${encode(JSON.stringify(claims))}.${signature}`;
const changedClaims = readExample(changedToken).claims;
```

`changedToken` 的末尾仍拼接原来的 `signature`，没有重新计算认证码。执行：

```bash
node structure/walkthrough.mjs tamper
```

预期输出：

```text
原角色：user
修改后角色：admin
原认证码：保留
解码：成功
原令牌验签：通过
修改后令牌验签：失败
```

“解码：成功”来自实际解析修改后的令牌；里面确实写着管理员角色。但载荷编码已经改变，原认证码与新的签名输入不再匹配，因此修改后验签失败。

能修改字符串，不等于能生成匹配的认证码。这个操作没有秘密密钥参与重新计算，无法依靠原认证码通过验证。

### 5. 只改变 JSON 排版

把声明变成带缩进的 JSON，再调整键的顺序。两次都保留原头部与原认证码：

```js
const originalJson = Buffer.from(payload, 'base64url').toString('utf8');
const claims = JSON.parse(originalJson);
const prettyJson = JSON.stringify(claims, null, 2);
const reorderedJson = JSON.stringify(Object.fromEntries(Object.entries(claims).reverse()));
const prettyToken = `${header}.${encode(prettyJson)}.${signature}`;
const reorderedToken = `${header}.${encode(reorderedJson)}.${signature}`;
```

执行并比较实际文本：

```bash
node structure/walkthrough.mjs reformat
```

预期输出：

```text
原始 JSON：{"sub":"member-a","role":"user","iat":1800000000,"exp":1800000120}
增加空白后：
{
  "sub": "member-a",
  "role": "user",
  "iat": 1800000000,
  "exp": 1800000120
}
调整键顺序后：{"exp":1800000120,"iat":1800000000,"role":"user","sub":"member-a"}
增加空白后验签：失败
调整键顺序后验签：失败
```

三个 JSON 对象解析后的字段和值相同，空白与键顺序却不同，编码后的载荷也随之改变。认证码针对原始编码输入计算，验证过程不会把新旧 JSON 先统一排版再比较含义，所以两种改动都使原认证码失效。

这一步验证的是字节变化与匹配关系，不是角色、签发时刻或过期时刻的业务含义。

### 6. 比较两种密钥的能力

共享秘密密钥的另一持有者改变主体，并为新声明生成认证码；数字签名则另生成一对 RSA 公私钥，用私钥签发、公钥验证：

```js
const sharedClaims = { ...example.claims, sub: 'other-holder-subject' };
const sharedToken = await new SignJWT(sharedClaims)
  .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).sign(example.secret);
const sharedVerified = await checkSignature(sharedToken, example.secret);
const { privateKey, publicKey } = await generateKeyPair('RS256', { modulusLength: 2048 });
const rsaToken = await new SignJWT(example.claims)
  .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(privateKey);
const rsaVerified = await checkSignature(rsaToken, publicKey, 'RS256');
```

这里的 HS256 是消息认证，生成与验证使用同一把秘密密钥。RS256 是数字签名，生成使用私钥，验证使用公钥。

仅持有公钥时，再实际尝试签发：

```js
let publicSigningRejected = false;
try {
  await new SignJWT(example.claims).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(publicKey);
} catch (error) {
  if (!(error instanceof TypeError) && !(error instanceof errors.JOSEError)) throw error;
  publicSigningRejected = true;
}
```

执行：

```bash
node structure/walkthrough.mjs keys
```

预期输出：

```text
共享密钥重新签发的主体：other-holder-subject
共享密钥重新签发后验签：通过
私钥签发、公钥验签：通过
仅用公钥签发：失败
```

共享秘密密钥的持有者既能验证也能生成认证码。主体改变后仍能通过验签，因为这次生成了新的认证码；第四步则保留了原认证码。

私钥生成的数字签名能由公钥验证，但仅用公钥的签发调用被拒绝。分发公钥用于验证，不赋予接收方生成该数字签名的能力。公钥是否来自可信签发方仍需另行检查，见 [验签公钥与密钥轮换](/jwt/verification-keys)。

### 实验验收

在 `lab/jwt/` 执行：

```bash
node --test structure/*.test.mjs
```

预期 29 项测试通过，0 项失败。对照操作还应能确认：

- 不提供密钥可以读取头部和声明。
- 正确秘密密钥验签通过，错误密钥失败。
- 修改角色后仍能解码，但原认证码验证失败。
- JSON 的值未变，改变排版或键顺序仍会使原认证码失效。
- 掌握共享秘密密钥可以重新签发；公钥只能用于对应数字签名的验证。

脚本中的断言检查实际结果是否符合预期；预期的验签失败属于实验通过。断言不符合预期或发生程序错误时，命令以非零退出码结束。

找不到 `jose` 时，核对当前目录并重新执行依赖安装命令。其他结果不符时，保留完整报错、步骤名称和实际输出，运行上述测试定位失败项，不通过删除测试或放宽断言消除问题。

整组结果列表使用 `pnpm run observe -- structure`，完整机器可读结果使用 `pnpm run observe -- structure --json`。业务授权、声明快照与凭证副本的边界见 [使用边界](/jwt/usage-boundaries)。
