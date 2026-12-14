rex.action{
  name = "find_task",
  title = "Find Task…",
  keywords = "tab session work item",
  run = function()
    rex.client.queue("pane.go_to")
  end,
}

rex.bind("cmd+j", "find_task")
