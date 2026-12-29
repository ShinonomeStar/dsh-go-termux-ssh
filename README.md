# DSH Go Termux SSH

让 Android 上的 DSH Go Agent 通过本机 SSH 使用 Termux 的命令、已安装的软件包和文件。SSH 已可用时，Agent 直接执行任务。遇到端口拒绝连接时，Agent 用一次 DSH Go 手机操控计划打开 Termux Ultra、点击「新会话」，紧接着连续返回三次，然后复查 SSH 并继续任务。切回原界面发生在手机操控计划中，无需等 Agent 回复结束。

插件提供 `termux_ssh_status` 和 `termux-ssh` 技能。状态工具通过 `termux` SSH 别名运行 `whoami`。技能引导 Agent 调用 DSH Go 自带的前台手机操控工具，然后通过 SSH 执行用户请求的命令。正常启动流程无需 Root、Shizuku 或 ADB。

## 实测环境

| 项目 | 版本 |
| --- | --- |
| 插件 | `0.3.4` |
| Termux 分支 | **Termux Ultra `5.2.6.R16`**，包名 `com.termux`，版本代码 `1878` |
| DSH Go | Android `2.3.3`，使用本机引擎 |
| 设备 | 小米 17 Pro Max，Android 17 |

这组环境中，前台打开、创建会话、三次返回的流程连续实测成功三次。自动启动按可见文字「新会话」定位，返回次数也以这版 Ultra 的界面为准。官方 Termux、其他分支、其他语言界面及其它版本的自动启动流程尚未验证。已经能通过 `ssh termux` 连上的环境可以单独使用 SSH 状态检查和命令执行。

## 下载与安装

1. 在 [GitHub Release](https://github.com/ShinonomeStar/dsh-go-termux-ssh/releases/tag/v0.3.4) 或 [Gitea Release](https://git.cloudstar.link/shinonome/dsh-go-termux-ssh/releases/tag/v0.3.4) 下载 **`dsh-go-termux-ssh-0.3.4.tgz`**，直接保留压缩包。
2. 在 Android 版 DSH Go 连接**本机引擎**，进入「设置 → 插件 → 已安装 → 从本地导入」。如果已装同名旧版，先在插件详情卸载旧版，再导入新版。
3. 选择 `.tgz`，确认包名和版本，安装并启用。按 App 提示重启本机引擎，然后新建一个本机对话。
4. 在「设置 → 手机操控」打开手机操控，按页面提示开启「DSH 手机操控」无障碍服务和通知。使用时保持手机亮屏、解锁，并在 DSH Go 弹出授权时确认。详见 [DSH Go 手机操控指南](https://github.com/ccch1mneyyy/dsh-go/blob/v2.3.3/docs/guide/zh/04-phone-control.md)。

如果 DSH Go **本机对话的终端**里已配置 `termux` 别名，并且在 Ultra 新建会话时会启动 `sshd`，可直接跳到[使用](#使用)。初次配置按下节操作。

## 首次配置 SSH

下面使用同一部手机上的 IPv4 回环地址 `127.0.0.1:8022` 和公钥认证。DSH Go 本机终端与 Termux 是两个环境，命令按小节分别执行。

### 1. Termux Ultra 安装 OpenSSH

打开 Ultra，点击「新会话」，运行以下命令。记下 `whoami` 的输出，后面用作 SSH 用户名。

```sh
pkg install openssh procps
ssh-keygen -A
whoami
```

### 2. 在 DSH Go 本机终端生成客户端密钥

进入本机对话，打开「全部功能 → 终端」。如果已有适用于这个连接的密钥，沿用原密钥即可。新建时用专用文件名，并在工具询问时避免覆盖已有文件。此插件进行非交互连接，使用带口令的密钥时需要先将其加载到本机引擎可用的 `ssh-agent`。

```sh
mkdir -p ~/.ssh
chmod 700 ~/.ssh
ssh-keygen -t ed25519 -f ~/.ssh/dsh_termux_ed25519 -C dsh-go-termux
cat ~/.ssh/dsh_termux_ed25519.pub
```

复制输出的 **`.pub` 公钥**。回到 Termux Ultra，把这行公钥追加到 `~/.ssh/authorized_keys`，保留已有条目。将示例中的整行公钥替换为刚才复制的内容。

```sh
mkdir -p ~/.ssh
chmod 700 ~/.ssh
printf '%s\n' 'ssh-ed25519 此处替换为完整的客户端公钥' >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

### 3. 让 Ultra 新建会话时启动 `sshd`

在 Termux Ultra 将以下内容加入所用交互 Shell 的启动文件。使用 Bash 时可放入 `~/.bashrc`。如果新会话启动的是登录 Bash，请检查它实际读取的登录配置（按顺序取 `~/.bash_profile`、`~/.bash_login`、`~/.profile` 中第一个可读的文件），必要时在里面加一行 `. "$HOME/.bashrc"`。已有可用的 `sshd` 启动配置时可沿用。

```sh
case $- in
  *i*)
    if ! pgrep -x sshd >/dev/null 2>&1; then
      "$PREFIX/bin/sshd" -p 8022 \
        -o ListenAddress=127.0.0.1 \
        -o PasswordAuthentication=no \
        -o KbdInteractiveAuthentication=no
    fi
    ;;
esac
```

新建一次会话以应用配置。Termux Ultra 的「新会话」负责启动终端，终端的启动文件负责启动 `sshd`。

### 4. 在 DSH Go 本机终端配置别名并验证

在 Termux Ultra 运行 `cat "$PREFIX/etc/ssh/ssh_host_ed25519_key.pub"`，复制服务端公钥。在 **DSH Go 本机终端** 将实际公钥按下面格式追加到 `~/.ssh/known_hosts`。如果这个地址已有记录，先核对指纹再处理旧条目。

```sh
printf '%s\n' '[127.0.0.1]:8022 ssh-ed25519 此处替换为服务端公钥数据' >> ~/.ssh/known_hosts
chmod 600 ~/.ssh/known_hosts
```

在 **DSH Go 本机终端** 编辑 `~/.ssh/config`，加入以下配置。把 `User` 替换成 Ultra 里 `whoami` 的结果。如果已有 `Host termux`，编辑原配置。

```ssh-config
Host termux
    HostName 127.0.0.1
    Port 8022
    User u0_a123
    IdentityFile ~/.ssh/dsh_termux_ed25519
    IdentitiesOnly yes
    StrictHostKeyChecking yes
```

```sh
chmod 600 ~/.ssh/config
ssh -o BatchMode=yes termux whoami
```

输出应与 Ultra 中的 `whoami` 一致。插件通过本机引擎的 `/usr/bin/ssh` 读取这个别名。

## 使用

在 DSH Go 的本机对话中直接描述任务，例如：

- 「用 Termux 执行 `pwd`，告诉我当前目录。」
- 「用 Termux 列出下载文件夹的文件名。」
- 「用 Termux 检查是否安装了 `python`。」

手动验证也可在 DSH Go 本机终端运行 `ssh termux 'pwd; command -v pkg'`。引号中的命令在 Termux 运行。读取 Android 下载目录时，先在 Termux Ultra 开通共享存储访问，例如运行 `termux-setup-storage` 并按系统提示授权，再使用 `~/storage/downloads`。

## 排查

| 现象或状态 | 检查方法 |
| --- | --- |
| 找不到「从本地导入」 | 核对当前安装目标为 Android 本机引擎，并退出安全模式。 |
| 找不到 `termux_ssh_status` | 检查插件是否启用，按提示重启本机引擎，再新建本机对话。 |
| 手机操控不可用 | 检查 DSH Go 的手机操控与无障碍服务是否已开启，手机是否保持解锁亮屏，并查看授权提示。 |
| 找不到「新会话」，或返回后仍留在 Ultra | 核对 Ultra 版本、界面语言与入口是否和实测环境一致。进到总览页后可看到「新会话」快捷入口。 |
| `not_listening` | 核对新会话是否实际加载了启动文件，以及 OpenSSH 是否监听 `127.0.0.1:8022`。 |
| `authentication` | 核对 `User`、`IdentityFile` 和 Ultra 的 `authorized_keys`。 |
| `host_key` | 从 Ultra 重新确认主机密钥与指纹，再修正 DSH Go 的 `known_hosts`。 |
| `unavailable`、`timeout` 或 `failed` | 在 DSH Go 本机终端运行 `ssh -v -o BatchMode=yes termux whoami`，按错误检查别名、OpenSSH 和监听端口。 |

## 从源码打包

用 Node.js 和 npm 在仓库根目录运行 `npm pack`，所得 `.tgz` 可按上述步骤导入。`lib/` 实现 SSH 状态检查，`skills/termux-ssh/SKILL.md` 描述手机操控和 SSH 流程，`cordis.patch.yml` 注册插件。安装包的 DSH 引擎版本范围以 `package.json` 中的 `engines` 为准。
