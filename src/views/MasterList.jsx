import Markdown from '../components/Markdown'
import Page from '../components/Page'
import { masterList } from '../lib/data'

// The file's own top heading ("Shopping List") would read as the weekly list.
const body = masterList.replace(/^# .*\n/, '')

export default function MasterList() {
  return <Page title="Master shopping list"><Markdown>{body}</Markdown></Page>
}
