{ config, pkgs, ... }:

let
  # Machine-wide instructions shared by every coding agent. Declared once here and handed to Claude Code
  # through `programs.claude-code.context` below, so ~/AGENT.md and ~/.claude/CLAUDE.md never drift apart.
  agentContext = ''
    # Agent instructions
    - Projects live in ~/GIT.
    - Environment is NixOS with flakes, Home Manager and sops-nix.
    - The system configuration lives in ~/GIT/nixos-config with secrets encrypted with SOPS.
    - Never write a plaintext secret into a Nix file.
    - The shell is zsh.
    - Avoid to change the system by editing read-only files under /nix/store.
    - Change the system by editing the configuration, never imperatively.
    - Comments and commit messages are written in English.
  '';
in
{
  # Instructions shared with the other agents (opencode, Zed).
  home.file."AGENT.md".text = agentContext;

  # Electric Blue mod: warm high-tech blue look with an animated circuit backdrop
  # (desktop/mobile apps), sparks under the fullscreen terminal and a charge gauge
  # in the status line. The electricity grows as the context window fills.
  #
  # Linked as one directory symlink into the store rather than through
  # `programs.claude-code.plugins`: that option links each top-level entry
  # separately, and Claude Code refuses a mod whose files resolve outside its folder.
  home.file.".claude/skills/electric-blue".source = ./plugins/electric-blue;

  # Shared MCP connectors
  # https://home-manager-options.extranix.com/?query=programs.mcp
  #
  # Secrets never reach the store: only the path of the SOPS-decrypted file does.
  # Home Manager generates a wrapper script that reads that file when the server starts,
  # so this does not depend on shell exports (the MCP server is spawned by Claude Code, not by zsh).
  programs.mcp = {
    enable = true;
    servers = {
      mindwtr = {
        command = "${pkgs.nodejs_22}/bin/npx";
        args = [ "-y" "mindwtr-mcp" "--write" ];
        env = {
          MINDWTR_MCP_CLOUD_URL.file = config.sops.secrets.MINDWTR_MCP_CLOUD_URL.path;
          MINDWTR_MCP_CLOUD_TOKEN.file = config.sops.secrets.MINDWTR_MCP_CLOUD_TOKEN.path;
        };
      };
      n8n = {
        type = "http";
        url = "https://workflow.heuzef.com/mcp-server/http";
      };
    };
  };

  # Claude Code: Anthropic's official CLI
  # https://home-manager-options.extranix.com/?query=programs.claude-code
  #
  # This module manages:
  #   ~/.claude/settings.json
  #   ~/.claude/CLAUDE.md
  #   ~/.claude/skills/claude-code-home-manager/.mcp.json  (MCP connectors)
  #
  # NOTE: those files become read-only symlinks into the store.
  # They can no longer be edited through /config or `claude mcp add`, everything goes through this file from now on.
  programs.claude-code = {
    enable = true;
    package = pkgs.claude-code;

    # Pull in the servers declared in programs.mcp above.
    enableMcpIntegration = true;

    # ~/.claude/CLAUDE.md
    context = agentContext;

    # ~/.claude/settings.json
    settings = {
      model = "opus";
      env.CLAUDE_CODE_EFFORT_LEVEL = "high";
      theme = "auto";
      agentPushNotifEnabled = true;
      skipDangerousModePermissionPrompt = true;
      includeCoAuthoredBy = false;
      voiceEnabled = true;
      permissions.defaultMode = "auto";

      # Third-party marketplaces: Claude Code clones them and installs the plugins enabled below.
      extraKnownMarketplaces = {
        # Skill for building sites with the Blowfish Hugo theme.
        blowfish.source = {
          source = "github";
          repo = "nunocoracao/blowfish";
        };
      };

      enabledPlugins = {
        "blowfish@blowfish" = true;

        # Synced from claude.ai but unused in the CLI: keep them out of the session context.
        "data@synced" = false;
        "cowork-plugin-management@synced" = false;
      };
      skillOverrides = {
        "anthropic-skills:docx" = "user-invocable-only";
        "anthropic-skills:pdf" = "user-invocable-only";
        "anthropic-skills:pptx" = "user-invocable-only";
        "anthropic-skills:xlsx" = "user-invocable-only";
        "anthropic-skills:docs" = "user-invocable-only";
        "anthropic-skills:deep-research" = "user-invocable-only";
        "anthropic-skills:morning" = "user-invocable-only";
        "anthropic-skills:computer-use" = "user-invocable-only";
        "anthropic-skills:chrome-browser" = "user-invocable-only";
        "anthropic-skills:built-in-browser" = "user-invocable-only";
        "anthropic-skills:google-workspace" = "user-invocable-only";
        "anthropic-skills:import-memory" = "user-invocable-only";
        "anthropic-skills:skill-creator" = "user-invocable-only";
      };
    };
  };
}
