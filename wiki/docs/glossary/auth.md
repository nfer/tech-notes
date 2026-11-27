---
title: 认证与令牌术语
order: 1
glossary: false
---

# 认证与令牌术语

认证与令牌中的签名、加密及相关标准具有不同的含义。

## JWT {#jwt}

JWT 是以 JSON 表达一组声明的令牌格式，全称是 JSON Web Token，通常通过签名、消息认证或加密保护其中的声明。

声明描述主体、签发方、有效期等信息。JWT 可以采用 JWS 或 JWE 形式；常见的三段式 JWT 采用 JWS 紧凑格式。JWT 本身不规定登录、会话或吊销策略，也不保证其中的业务信息始终与数据库一致。

相关笔记：[JWT 的三段结构](/jwt/structure)、[声明的含义与校验](/jwt/claims)、[登录语义与吊销](/jwt/login-semantics)。

## JOSE {#jose}

JOSE 是围绕 JSON 数据签名和加密的一组标准，全称是 JSON Object Signing and Encryption。

JSON 是数据格式；JOSE 规定如何对数据进行签名或加密。JWS 和 JWE 都属于这组标准。JOSE Header 是描述所用算法、密钥等参数的头部。

相关笔记：[header 与签名算法](/jwt/header)。

## JWS {#jws}

JWS 是为数据提供数字签名或消息认证保护的格式，全称是 JSON Web Signature；它能用于验证数据是否被修改，但不会隐藏数据内容。

数字签名使用私钥签发、公钥验证；消息认证使用共享密钥生成并验证认证码。日常登录中常见的三段式 JWT 采用 JWS 紧凑格式，内容可以直接解码读取。

相关笔记：[JWT 的三段结构与签名输入](/jwt/structure)。

## JWE {#jwe}

JWE 是加密数据的格式，全称是 JSON Web Encryption；读取其中的数据需要相应的解密密钥。

JWE 的紧凑格式有五段。与 JWS 相比，它还保护内容的机密性，使没有解密密钥的一方无法读取明文。

相关笔记：[JWT 中的签名与加密格式](/jwt/structure#签名不是加密)。

## HMAC {#hmac}

HMAC 是用共享密钥和哈希函数生成消息认证码的方法，全称是 Hash-based Message Authentication Code，用于验证数据是否被修改以及是否由持有密钥的一方生成。

生成和验证认证码需要同一把密钥，因此任何能够验证的一方也能生成认证码。它不会隐藏消息内容，也不能像数字签名那样区分签发方与验证方。

相关笔记：[HMAC 与 HS256 的签名计算](/jwt/structure#签名怎么算-hmac-与-hs256)。

## SHA {#sha}

SHA 是安全哈希算法家族，全称是 Secure Hash Algorithm，用于将任意长度的数据计算为固定长度的摘要。

不同成员的安全性和输出长度不同，不能把整个家族视为同一个算法。SHA-256 输出 256 位摘要；HMAC-SHA256 表示使用 SHA-256 的 HMAC。单独计算哈希不需要密钥，因此不能仅凭哈希值证明数据由谁生成。

相关笔记：[HMAC 与 HS256 的签名计算](/jwt/structure#签名怎么算-hmac-与-hs256)。

## RSA {#rsa}

RSA 是一类使用公钥和私钥的非对称密码算法，名称取自提出者 Rivest、Shamir、Adleman 的姓氏，可配合相应方案用于加密或数字签名。

在数字签名场景，私钥用于签名，公钥用于验证；公钥不能用于生成签名。算法标识还规定具体的签名方案和哈希算法，不能仅凭 RSA 这个名称确定全部参数。

相关笔记：[header 中的签名算法标识与白名单](/jwt/header#alg-唯一必填的字段)。

## UUID {#uuid}

UUID 是通用唯一标识符，全称是 Universally Unique Identifier，长度为 128 位，用于在不同设备和系统中生成碰撞概率极低的标识。

不同版本使用不同的生成方法。随机型 UUID 可以用作令牌的唯一标识，但标识本身不证明身份，也不能替代签名或权限校验。

相关笔记：[令牌的唯一标识与吊销](/jwt/login-semantics#jti-一张票自己的标识)。

## OAuth {#oauth}

OAuth 是授权框架，使应用能够取得访问受保护资源的许可，而不必直接获取资源所有者的密码；常见版本是 OAuth 2.0。

OAuth 2.0 也常写作 OAuth2。访问令牌表示授予的访问许可，不要求采用 JWT 格式。OAuth 本身不规定如何向应用证明用户身份；这类身份认证由 OIDC 等协议补充。

相关笔记：[Bearer 凭证与令牌类型](/jwt/http-auth#bearer-是什么)。

## DPoP {#dpop}

DPoP 是将访问令牌绑定到客户端公钥，并要求请求附带私钥持有证明的机制，全称是 Demonstrating Proof of Possession，用于限制被盗令牌的重放。

客户端为请求生成签名证明，服务端检查证明、令牌与密钥的绑定以及请求信息。攻击者只有令牌、没有相应私钥时，通常无法生成有效证明；服务端仍需校验证明的时效并防止证明本身被重放。

相关笔记：[HTTP 认证方式中的持有证明](/jwt/http-auth#附录-其他-authorization-scheme)。

## SSO {#sso}

SSO 是单点登录，全称是 Single Sign-On，使用户完成一次身份认证后，可以访问多个相互信任的应用而不必逐个重新登录。

各应用仍需建立自己的访问状态并判断权限。单点登录不等于只能在一台设备登录，也不代表所有应用自动拥有相同的权限或退出行为。

相关笔记：[HTTP 中的企业内网认证方式](/jwt/http-auth#附录-其他-authorization-scheme)。

## SPNEGO {#spnego}

SPNEGO 是在通信双方支持的身份认证机制中协商选用一种的协议，用于在统一接口下完成认证机制选择。

它常用于企业内网的 HTTP 协商认证，并配合 Kerberos 等机制。Kerberos 是基于票据的网络身份认证协议；SPNEGO 负责协商，本身不替代被选中的认证机制。

相关笔记：[HTTP 中的协商认证方式](/jwt/http-auth#附录-其他-authorization-scheme)。

## JWKS {#jwks}

JWKS 是 JSON 格式的密钥集合，全称是 JSON Web Key Set，常用于发布验证数字签名所需的公钥及其标识。

验证方可以根据令牌中的密钥标识选择已信任集合中的公钥。密钥集合的来源必须由验证方确定，不能因为令牌提供了某个地址就信任它。通用的密钥集合格式也能表示私钥或对称密钥，这些秘密材料不应公开发布。

相关笔记：[密钥标识与选择边界](/jwt/header#typ-和-kid)。

## OIDC {#oidc}

OIDC 是建立在 OAuth 2.0 之上的身份认证协议，全称是 OpenID Connect，使应用能够验证用户身份并获得约定的身份信息。

它引入采用 JWT 格式的身份令牌，供应用核验认证结果。身份令牌与用于调用受保护资源的访问令牌用途不同，不能仅凭它们外观相似就互换使用。
