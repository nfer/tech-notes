---
title: Web 与安全术语
order: 2
glossary: false
---

# Web 与安全术语

数据格式、通信协议与攻击方式分别描述数据如何表达、如何传输以及可能遭受什么威胁。

## JSON {#json}

JSON 是用文本表示对象、数组、字符串、数字等数据的数据交换格式，全称是 JavaScript Object Notation，可由多种编程语言读写。

JSON 规定数据的表达方式，不提供签名或加密。同一组数据可以使用不同的空白和排版，因此含义相同的 JSON 文本也可能具有不同的字节序列。

相关笔记：[JWT 的签名输入与编码](/jwt/structure#签名到底签了什么)。

## HTTP {#http}

HTTP 是客户端与服务端交换请求和响应的应用层协议，全称是 Hypertext Transfer Protocol，规定请求方法、状态码、消息头等通信语义。

HTTP 本身不保证传输内容的机密性；通过 HTTPS 传输时，通信会受到 TLS 保护。认证信息可以通过消息头等载体发送，但协议名称不决定凭证本身是否加密。

相关笔记：[HTTP 授权与 Bearer](/jwt/http-auth)。

## HTTPS {#https}

HTTPS 是使用 TLS 保护通信的 HTTP，常称为 Hypertext Transfer Protocol Secure，用于加密传输、检测篡改并验证通信对端。

保护范围是 TLS 连接两端之间的传输。数据到达服务端或终止加密连接的网关后仍可被读取，因此 HTTPS 不会使令牌在日志、浏览器存储等位置自动保密。

相关笔记：[HTTP 中的令牌传输方式](/jwt/http-auth#在-http-里怎么放)。

## TLS {#tls}

TLS 是为通信提供加密、完整性保护和对端认证的协议，全称是 Transport Layer Security，常用于保护 Web 请求的传输。

常见 Web 连接通过证书验证服务端身份，客户端身份认证则取决于具体配置。TLS 保护通信连接，不替代应用对用户身份、令牌有效期或访问权限的判断。

相关笔记：[JWT 的签名与传输加密](/jwt/structure#签名不是加密)。

## CSRF {#csrf}

CSRF 是跨站请求伪造，全称是 Cross-Site Request Forgery，攻击者诱使用户浏览器携带已有认证凭证，向目标站点发送用户并非有意发起的请求。

风险通常与浏览器自动携带的凭证有关。防护需要结合请求来源校验、防伪造令牌以及浏览器对跨站凭证携带的限制；仅阻止脚本读取凭证并不能阻止浏览器发送它。

相关笔记：[Cookie 作为认证凭证载体](/jwt/http-auth#在-http-里怎么放)。

## DoS {#dos}

DoS 是拒绝服务，全称是 Denial of Service，通过耗尽计算、连接、带宽等资源，或触发系统故障，使正常用户无法获得服务。

高成本操作也可能成为攻击目标，例如大量触发密码哈希计算。限制请求频率、控制并发和资源消耗等措施用于降低此类影响，令牌验签本身不能解决全部拒绝服务问题。

相关笔记：[登录请求的成本与限速](/jwt/login-semantics#多登录几次会怎样)。
