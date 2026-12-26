-- OpenCode Native reports its own executable name for OSC 7577.
rex.set("resume.trust.opencode-native", {
  command = { "opencode-native", "--session", rex.match.id { prefix = "ses_" } },
})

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
local windows = package.config:sub(1, 1) == "\\"

local function homeDirectory()
  if windows then return os.getenv("USERPROFILE") or os.getenv("HOME") end
  return os.getenv("HOME")
end

local function normalizePath(path)
  local normalized = path:gsub("\\", "/"):gsub("[\r\n]+$", ""):gsub("/+$", "")
  if windows then normalized = normalized:lower() end
  return normalized
end

local function samePath(a, b)
  return a ~= nil and b ~= nil and normalizePath(a) == normalizePath(b)
end

local function hostPath(path)
  if windows then return (path:gsub("/", "\\")) end
  return path
end

local function terminalDirectory(session, block)
  local process = assert(rex.call(terminal .. ".process", { session_id = session, block_id = block }))
  if process.last_exit then return end
  local cwd = process.foreground and process.foreground.cwd or process.child and process.child.cwd
  if not cwd then error("Rex couldn't read a terminal directory. Try again.", 0) end
  return cwd
end

local function waitForDirectory(session, block, expected)
  for attempt = 1, 40 do
    local process = rex.call(terminal .. ".process", { session_id = session, block_id = block })
    if process then
      if process.last_exit then return false end
      local cwd = process.foreground and process.foreground.cwd or process.child and process.child.cwd
      if cwd then return samePath(cwd, expected) end
    end
    if attempt < 40 then
      assert(rex.exec({ "node", "-e", "setTimeout(function () {}, 100)" }, { timeout = 5 }))
    end
  end
  return false
end

local function projectCatalog(ctx, directories)
  local argv = { "node", ".config/zana/repos.mts", "projects" }
  for _, cwd in ipairs(directories) do argv[#argv + 1] = cwd end
  local result
  if ctx.session_id then
    -- With no block or cwd, Rex starts in the session host's home.
    result = assert(rex.exec.session(argv))
  elseif not ctx.server then
    result = assert(rex.exec(argv, { cwd = assert(homeDirectory()), timeout = 10 }))
  else
    error("Focus a session on the project host.", 0)
  end
  if not result.ok or result.truncated then
    error("Check Node 24+, Git and ~/.config/zana/repos.mts on the project host.", 0)
  end
  return assert(rex.json.decode(result.output or result.stdout))
end

local function projectSessions(ctx)
  local directories, owners, existing = {}, {}, {}
  local host = assert(rex.call("server.status")).host_id
  if not host then error("Rex couldn't identify the project host.", 0) end
  -- Read every session without joining it or taking ownership of its panes.
  local sessions = assert(rex.call("session.attach_all", { event_scope = "session" }))
  for _, session in ipairs(sessions.sessions or {}) do
    existing[session.session_id] = true
    local panes = assert(rex.session.list_blocks{ session_id = session.session_id })
    for _, pane in ipairs(panes.blocks or {}) do
      if pane.placement == "placed" and pane.creator_name == terminal and pane.host_id == host then
        local cwd = terminalDirectory(session.session_id, pane.block_id)
        if cwd then
          directories[#directories + 1] = cwd
          owners[#directories] = session
        end
      end
    end
  end

  local projects = projectCatalog(ctx, directories)
  for _, project in ipairs(projects) do
    local seen = {}
    project.existing = existing
    project.sessions = {}
    for _, index in ipairs(project.matches) do
      local session = assert(owners[index + 1])
      if not seen[session.session_id] then
        seen[session.session_id] = true
        project.sessions[#project.sessions + 1] = {
          id = session.session_id, title = session.label, subtitle = session.session_id, icon = "terminal",
        }
      end
    end
    project.detail = seen[ctx.session_id] and "Current" or #project.sessions > 0 and "Switch" or "Open"
  end
  return projects
end

local function refreshProject(ctx, selected)
  for _, project in ipairs(projectSessions(ctx)) do
    if project.name == selected.name and project.path == selected.path then return project end
  end
  error("That project is no longer available.", 0)
end

local function sessionExists(id)
  for _, session in ipairs(assert(rex.call("session.list")).sessions or {}) do
    if session.session_id == id then return true end
  end
  return false
end

local function createProject(ctx, project)
  -- Rex limits retry keys to 128 bytes, even for multibyte names and long paths.
  local key = 0
  for i = 1, #project.path do key = (key * 131 + project.path:byte(i)) % 4294967296 end
  local request = {
    label = project.name,
    idempotency_key = "zana:open:" .. key,
    initial_windows = {{
      window_label = project.name,
      layout = rex.layout.block{ flavor = terminal .. ".shell", options = { cwd = project.path } },
    }},
  }
  for attempt = 1, 4 do
    local created = assert(rex.call("session.create", request))
    if not project.existing[created.session_id] and sessionExists(created.session_id) then
      local first = created.initial_windows[1]
      if not waitForDirectory(created.session_id, first.block_ids[1], project.path) then
        error("Rex did not open the selected project directory.", 0)
      end
      rex.client.queue("session.select", { session_id = created.session_id, window_id = first.window_id })
      return
    end
    -- Rex can replay a cached result after the session closed or moved to another project.
    if attempt == 4 then error("Rex keeps returning stale sessions. Try again later.", 0) end
    project = refreshProject(ctx, project)
    if project.detail ~= "Open" then error("Project sessions changed. Try again.", 0) end
    request.idempotency_key = "zana:reopen:" .. created.session_id
  end
end

local function pickItem(title, placeholder, rows)
  local id, why = rex.ui.pick{ title = title, placeholder = placeholder, items = rows }
  if not id and why ~= "cancelled" then error(why or "Picker unavailable", 0) end
  return id
end

rex.action{
  name = "open_project",
  title = "Open Project…",
  category = "Git",
  keywords = "git repository bookmark session switch",
  run = function(ctx)
    local rows, bookmarks = {}, {}
    for _, project in ipairs(projectSessions(ctx)) do
      bookmarks[project.name] = project
      rows[#rows + 1] = {
        id = project.name, title = project.name, subtitle = project.path, detail = project.detail, icon = "folder",
      }
    end
    if #rows == 0 then error("Bookmark a local Git checkout on this host first.", 0) end
    local name = pickItem("Open Project", "Filter projects…", rows)
    if not name then return end
    local selected = bookmarks[name]
    local project = refreshProject(ctx, selected)
    if project.detail == "Current" then return end
    if project.detail == "Open" and selected.detail == "Open" then return createProject(ctx, project) end

    local id
    if #project.sessions > 1 then
      id = pickItem("Choose Session", "Filter sessions…", project.sessions)
      if not id then return end
      project = refreshProject(ctx, selected)
    elseif #project.sessions == 1 then
      id = project.sessions[1].id
    end
    for _, session in ipairs(project.sessions) do
      if session.id == id then
        local view = assert(rex.session.view{ session_id = id })
        rex.client.queue("session.select", { session_id = id, window_id = assert(view.active_window_id) })
        return
      end
    end
    error("That session is no longer available.", 0)
  end,
}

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
      rows[#rows + 1] = { id = hostPath(path), title = branch, subtitle = path, icon = "branch" }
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
  local current = normalizePath(cwd)
  for _, row in ipairs(rows) do
    if samePath(cwd, row.id) then return row.id end
    local path = normalizePath(row.id)
    if current:sub(1, #path + 1) == path .. "/" then nested = true end
  end
  if nested then
    -- A subdirectory may belong to a submodule or an independent repository.
    local root = rex.exec.session({ "git", "rev-parse", "--show-toplevel" }, { block = pane.block_id })
    if root and root.ok and not root.truncated then
      for _, row in ipairs(rows) do
        if samePath(root.output, row.id) then return row.id end
      end
    end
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
  local opened = assert(rex.exec.session({ "node", "-p", "process.cwd()" }, { block = block }))
  if not opened.ok or not samePath(opened.output, row.id) then
    error("Rex did not open the selected directory.", 0)
  end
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
    local path = pickItem("Open Worktree", "Filter branches…", rows)
    if not path then return end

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
