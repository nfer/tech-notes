---
title: 认证与令牌术语
order: 1
glossary: false
---

# 认证与令牌术语

认证与令牌中的签名、加密及相关标准具有不同的含义。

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
