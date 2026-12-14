export interface SceneMeta {
  id: number;
  slug: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  takeaway: string;
  analogy: string;
  demoCues: string[];
  qaTips: { q: string; a: string }[];
}

export const SCENES_META: SceneMeta[] = [
  {
    id: 1,
    slug: 'meet-cassandra',
    shortTitle: 'Meet Cassandra',
    title: 'Meet Apache Cassandra',
    subtitle: 'A distributed, masterless NoSQL database built to never go down and scale to petabytes.',
    takeaway: 'Every node in Cassandra is equal — no master, no single point of failure, and writes scale linearly as you add machines.',
    analogy:
      'Instead of one giant boss librarian who gets overwhelmed and locks the library if they call in sick, Cassandra is a circle of equal teammates where anyone can help you immediately.',
    demoCues: [
      'Point out the 6 equal nodes arranged in a ring — notice none of them is labeled "Master" or "Primary".',
      'Click "Simulate Traffic Spike" to show how requests hit every node simultaneously instead of piling up on one server.',
      'Mention real-world users: Netflix (viewing history), Discord (trillions of messages), Apple, Uber, and IoT sensors.',
    ],
    qaTips: [
      {
        q: 'Who originally created Cassandra?',
        a: 'Facebook originally created it in 2008 for Inbox Search, combining Amazon Dynamo’s peer-to-peer ring with Google Bigtable’s wide-column storage model.',
      },
      {
        q: 'Is Cassandra a SQL or NoSQL database?',
        a: 'It is a distributed Wide-Column NoSQL database, though its query language (CQL) looks familiar to SQL.',
      },
    ],
  },
  {
    id: 2,
    slug: 'comparison',
    shortTitle: 'vs. Other DBs',
    title: 'Cassandra vs. Traditional Databases',
    subtitle: 'Why a peer-to-peer ring beats Master-Slave architecture for always-on write-heavy workloads.',
    takeaway: 'Traditional Primary-Replica databases bottleneck on one writer and suffer failover downtime; Cassandra spreads writes across every node with zero downtime.',
    analogy:
      'Think of a grocery store with 1 checkout lane (Master-Slave) versus 6 self-checkout lanes (Cassandra). If 1 lane breaks in a 6-lane store, shoppers simply step to the next lane.',
    demoCues: [
      'Click "Send Burst of Writes" and watch the left Primary node turn orange/red under pressure while Cassandra distributes writes cleanly.',
      'Click "Crash Primary / Kill 1 Node" — highlight the red DOWNTIME alert on the left while Cassandra keeps accepting writes without blinking.',
      'Point to the CAP Theorem badge: Cassandra prioritizes Availability + Partition Tolerance (AP) with tunable consistency.',
    ],
    qaTips: [
      {
        q: 'Does this mean Cassandra replaces PostgreSQL or MySQL?',
        a: 'No! Relational DBs are still better for complex JOINs and strict multi-row ACID banking transactions. Cassandra shines at massive write scale and 99.999% uptime.',
      },
    ],
  },
  {
    id: 3,
    slug: 'data-model',
    shortTitle: 'Data Model',
    title: 'Wide-Column Data Model',
    subtitle: 'Query-first modeling: Partition Keys tell Cassandra WHICH node; Clustering Columns decide HOW rows are sorted.',
    takeaway: 'Cassandra avoids slow distributed JOINs by storing pre-sorted rows together inside a single Partition shaped for your exact query.',
    analogy:
      'Instead of storing Users, Channels, and Messages in 3 separate binders and flipping back and forth (SQL JOIN), Cassandra keeps one pre-sorted folder per chat channel so grabbing the latest 5 messages is instant.',
    demoCues: [
      'Start on the SQL side to show 3 separate tables needing a JOIN.',
      'Click "Run Query: Latest #general messages" on Cassandra — show how it jumps straight to ONE partition key (#general) already sorted newest-first by the clustering column (created_at).',
      'Toggle "Storage Layout View" to show how Cassandra stores wide partitions as nested maps on disk.',
    ],
    qaTips: [
      {
        q: 'Why doesn’t Cassandra support JOINs?',
        a: 'Joining data scattered across hundreds of servers over the network would destroy latency and predictability. Instead, you denormalize data into query-specific tables.',
      },
    ],
  },
  {
    id: 4,
    slug: 'token-ring',
    shortTitle: 'Token Ring',
    title: 'Consistent Hashing & The Token Ring',
    subtitle: 'How Cassandra decides which server owns every piece of data — without a central lookup directory.',
    takeaway: 'Every partition key is hashed (Murmur3) into a token on a circular ring; walking clockwise finds its owning node instantly.',
    analogy:
      'Imagine a 12-hour clock face where each of 6 teammates owns a 2-hour slice. Any key hashes to a time on the clock — no boss needed to look up who owns 3:15.',
    demoCues: [
      'Type a student’s name or click a preset key (e.g. "user_alice") and click "Hash & Route" — watch the Murmur3 hash map it onto the ring and walk clockwise to its owner.',
      'Click "+ Add Node (Scale Out)" to show how adding a server smoothly splits the ring with minimal data movement — that is Linear Scalability.',
      'Toggle "Virtual Nodes (Vnodes)" ON to show how splitting each server into multiple smaller slices prevents hot spots.',
    ],
    qaTips: [
      {
        q: 'What happens to existing data when you add a node?',
        a: 'Only the keys belonging to the newly claimed token ranges stream over to the new node — you never have to rehash the entire database.',
      },
    ],
  },
  {
    id: 5,
    slug: 'replication-fault-tolerance',
    shortTitle: 'Replication & Gossip',
    title: 'Replication, Gossip & Fault Tolerance',
    subtitle: 'Staying 100% available even when servers crash — using Replicas, Gossip, Hinted Handoff, and Read Repair.',
    takeaway: 'Any node can act as Coordinator, copying each write to RF clockwise replicas while Gossip tracks health and Hinted Handoff catches down nodes up later.',
    analogy:
      'Gossip is peers texting each other "I’m alive!" every second. Hinted Handoff is leaving a sticky note for an absent friend and handing it to them the second they walk back in.',
    demoCues: [
      'Click any node to make it the Coordinator, set RF=3, and click "Write Data" to watch it replicate to 3 clockwise nodes.',
      'Toggle "Show Gossip" so students see decentralized heartbeat waves bouncing peer-to-peer.',
      'Click "Kill a Replica Node", send another write, and point out the glowing yellow HINT badge saved on the Coordinator.',
      'Click "Revive Node" and watch the yellow hint fly over and automatically heal the recovered server!',
    ],
    qaTips: [
      {
        q: 'What if a node stays dead for days?',
        a: 'Hints expire after a configurable window (default 3 hours) so the coordinator doesn’t run out of disk. After that, Anti-Entropy Repair (Merkle trees) or Read Repair syncs the node.',
      },
    ],
  },
  {
    id: 6,
    slug: 'tunable-consistency',
    shortTitle: 'Consistency',
    title: 'Tunable Consistency (R + W > N)',
    subtitle: 'Choose blazing speed or strict accuracy on every individual query.',
    takeaway: 'When Read replicas (R) + Write replicas (W) > Replication Factor (N), reads and writes are guaranteed to overlap — giving Strong Consistency.',
    analogy:
      'If 3 friends keep copies of your schedule: telling 1 friend and asking 1 random friend might get old info (Eventual). Telling 2 friends and asking any 2 guarantees at least 1 friend knows the latest update (Strong / QUORUM).',
    demoCues: [
      'Start with W=ONE, R=ONE (N=3). Note the amber badge: 1 + 1 ≤ 3 (Eventual). Click "Write v2 (1 replica fast)" then "Read (hit stale node)" to show a stale v1 read!',
      'Switch to W=QUORUM, R=QUORUM (2 + 2 > 3 -> Green Strong Consistency!). Click "Write v3" then "Read" — show how the queried nodes MUST overlap with an updated replica and pick the newest timestamp.',
      'Kill 1 node and test W=ALL (fails!) vs W=QUORUM (still succeeds with 2/3!).',
    ],
    qaTips: [
      {
        q: 'How does Cassandra decide which version wins when two replicas disagree?',
        a: 'Last-Write-Wins (LWW): every column value carries a microsecond timestamp, and the highest timestamp wins (triggering Read Repair for the stale replica).',
      },
    ],
  },
  {
    id: 7,
    slug: 'storage-engine',
    shortTitle: 'Write & Read Path',
    title: 'Inside a Node: Write Path & Read Path',
    subtitle: 'Why Cassandra writes are insanely fast — append-only LSM-Trees, SSTables, Compaction, and Bloom Filters.',
    takeaway: 'Cassandra NEVER searches or overwrites random spots on disk during a write — it appends sequentially to a CommitLog + RAM Memtable and returns immediately.',
    analogy:
      'Writing in Cassandra is like scribbling a new line at the bottom of a notepad (super fast!) instead of finding a page in a textbook, erasing it, and rewriting it. Later, Compaction neatly rewrites a clean copy.',
    demoCues: [
      'Click "Write Row" 4 times — watch each write hit CommitLog (disk safety) + sorted Memtable (RAM) at the same time, then automatically FLUSH into an immutable SSTable on disk.',
      'Click "Delete Key" to show a Tombstone — explain that even deletes are fast appends!',
      'Click "Run Compaction" to watch multiple SSTables merge into one clean table while old versions and tombstones vanish.',
      'Switch to "Read Path" tab and click "Trace Read" to show how Bloom Filters skip SSTables that definitely don’t hold the key.',
    ],
    qaTips: [
      {
        q: 'Why do we need a CommitLog if writes go to RAM (Memtable)?',
        a: 'RAM is volatile — if the server loses power before flushing to an SSTable, Cassandra replays the CommitLog on startup so zero acknowledged writes are lost.',
      },
    ],
  },
  {
    id: 8,
    slug: 'multi-dc',
    shortTitle: 'Multi-DC & Uses',
    title: 'Multi-Datacenter & Real-World Strengths',
    subtitle: 'Active-active global replication with LOCAL_QUORUM, plus when to choose (and skip) Cassandra.',
    takeaway: 'Cassandra treats multiple datacenters as first-class citizens — giving users fast local reads/writes while replicating across oceans asynchronously.',
    analogy:
      'Think of branch offices in New York and London: each office confirms local orders immediately so customers never wait on transatlantic cables, while syncing copies across the ocean in the background.',
    demoCues: [
      'Click "EU User Writes (LOCAL_QUORUM)" — point out the fast 4ms local ACK in EU-West followed by the async dashed packet replicating to US-East.',
      'Click "Simulate US-East Outage" — show that EU-West keeps serving traffic completely unaffected (true active-active disaster recovery).',
      'Walk through the bottom "Great For vs. Not Built For" decision guide so students leave with balanced engineering judgment.',
    ],
    qaTips: [
      {
        q: 'How is Cassandra different from MongoDB or DynamoDB?',
        a: 'MongoDB uses primary-secondary replica sets per shard (single writer per shard). DynamoDB is AWS-managed proprietary cloud-only, whereas Cassandra is open-source and runs anywhere (on-prem, multi-cloud, AWS).',
      },
    ],
  },
  {
    id: 9,
    slug: 'sandbox',
    shortTitle: 'Q&A Sandbox',
    title: 'Live Cluster Sandbox (Q&A Mode)',
    subtitle: 'Free-play interactive cluster to test any student or professor "What if...?" question live.',
    takeaway: 'Experiment freely with cluster size, Replication Factor, Consistency Levels, node failures, and live reads/writes in one unified view.',
    analogy:
      'Your live flight simulator for Apache Cassandra — break nodes, scale out, and prove how distributed systems behave right on screen.',
    demoCues: [
      'Invite the class: "Ask me any what-if scenario — like killing 2 nodes with RF=3 and QUORUM!"',
      'Click nodes directly on the ring to kill or revive them, add new nodes up to 8, and fire live Write/Read queries.',
      'Watch the Live Event Log on the right narrate every hash, replication hop, hint, read repair, or UnavailableException.',
    ],
    qaTips: [
      {
        q: 'What happens if RF=3, CL=QUORUM, and 2 replica nodes die?',
        a: 'Click two replicas dead on the ring and press Write — Cassandra immediately rejects the write with UnavailableException (only 1/2 ACKs), protecting your consistency guarantee!',
      },
    ],
  },
];
