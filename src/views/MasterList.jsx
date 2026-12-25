import Markdown from '../components/Markdown'
import Page from '../components/Page'
import { masterList } from '../lib/data'
import { titleCase } from '../lib/format'

// The file's own top heading ("Shopping List") would read as the weekly list.
const body = masterList.replace(/^# .*\n/, '')
  .replace(/^(#+ )(.*)$/gm, (_, hashes, text) => hashes + titleCase(text))

export default function MasterList() {
  return <Page title="Master Shopping List"><Markdown>{body}</Markdown></Page>
}
