rex.action{
  name = "find_task",
  title = "Find Task…",
  keywords = "tab session work item",
  run = function()
    rex.client.queue("pane.go_to")
  end,
}

rex.bind("cmd+j", "find_task")

local terminal = "com.superlogical.terminal"

local function worktrees(block)
  local git = assert(rex.exec.session(
    { "git", "worktree", "list", "--porcelain" }, { block = block }))
  if not git.ok then error("Focus a terminal in a Git checkout.", 0) end
  if git.truncated then error("Git's worktree list was truncated.", 0) end

  local rows = {}
  for record in (git.output .. "\n\n"):gmatch("(.-)\n\n") do
    local path = record:match("^worktree ([^\n]+)")
    local branch = record:match("\nbranch refs/heads/([^\n]+)")
    if not branch and record:find("\ndetached", 1, true) then
      branch = "Detached at " .. record:match("\nHEAD (%x+)"):sub(1, 8)
    end
    if path and branch and not record:find("\nprunable", 1, true) then
      rows[#rows + 1] = { id = path, title = branch, subtitle = path, icon = "branch" }
    end
  end
  if #rows == 0 then error("No Git worktrees found.", 0) end
  return rows
end

local function checkoutFor(rows, pane)
  local process = rex.block.call(terminal, "process", { block_id = pane.block_id })
  local cwd = process and process.foreground and process.foreground.cwd
  if not cwd then return end

  local nested = false
  for _, row in ipairs(rows) do
    if cwd == row.id then return cwd end
    if cwd:sub(1, #row.id + 1) == row.id .. "/" then nested = true end
  end
  if nested then
    -- A subdirectory may belong to a submodule or an independent repository.
    local root = rex.exec.session({ "git", "rev-parse", "--show-toplevel" }, { block = pane.block_id })
    if root and root.ok and not root.truncated then return root.output end
  end
end

local function findTabs(rows, current)
  local tabs = {}
  for _, pane in ipairs(assert(rex.session.list_blocks{}).blocks) do
    if pane.placement == "placed" and pane.creator_name == terminal then
      local path = checkoutFor(rows, pane)
      if path and (not tabs[path] or pane.block_id == current) then tabs[path] = pane end
    end
  end
  return tabs
end

local function showTab(ctx, block, window)
  assert(rex.session.focus_block{ block_id = block })
  rex.client.queue("session.select", { session_id = ctx.session_id, window_id = window })
end

local function openTab(ctx, row)
  -- Create before selecting: the client needs to see the new tab before it can focus it.
  local window = assert(rex.session.new_window{
    focus = false,
    window_label = row.title,
    layout = rex.layout.block{ flavor = terminal .. ".shell", options = { cwd = row.id } },
  })
  local block = window.block_ids[1]
  local opened = assert(rex.exec.session({ "pwd", "-P" }, { block = block }))
  if not opened.ok or opened.output ~= row.id then error("Rex did not open the selected directory.", 0) end
  showTab(ctx, block, window.window_id)
end

rex.action{
  name = "open_worktree",
  title = "Open Worktree…",
  category = "Git",
  keywords = "git branch switch checkout",
  run = function(ctx)
    if not ctx.block_id then error("Focus a terminal in a Git checkout.", 0) end
    local rows = worktrees(ctx.block_id)
    local tabs = findTabs(rows, ctx.block_id)
    for _, row in ipairs(rows) do
      local pane = tabs[row.id]
      row.detail = not pane and "Open" or pane.block_id == ctx.block_id and "Current" or "Switch"
    end
    local path, why = rex.ui.pick{
      title = "Open Worktree",
      placeholder = "Filter branches…",
      items = rows,
    }
    if not path then
      if why ~= "cancelled" then error(why or "Picker unavailable", 0) end
      return
    end

    local fresh = worktrees(ctx.block_id)
    for _, row in ipairs(fresh) do
      if row.id == path then
        local pane = findTabs(fresh, ctx.block_id)[path]
        if pane then return showTab(ctx, pane.block_id, pane.window_id) end
        return openTab(ctx, row)
      end
    end
    error("That worktree is no longer available.", 0)
  end,
}
