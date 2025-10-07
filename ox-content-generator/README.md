# Simple Content Generator

A Figma plugin that generates realistic mock content by reading layer names with special patterns. Created for internal use at [Oxide Computer Company](https://oxide.computer).

## How to Use

1. Select one or more frames/components in Figma
2. Run the plugin
3. All layers with special name patterns will be populated with mock data

## Layer Name Patterns

### Text Layers

- **`#date`** - Random date between 2019 and now
  - `#date(D MMM YYYY)` - Custom date format (e.g., "15 Jan 2023")
  - `#date(fromNow)` - Relative time (e.g., "3 hours ago")
  - `#date(compact)` - Short format (e.g., "2h", "3d", "1w")

- **`#number`** - Random number 0-100
  - `#number(1,50)` - Number between 1 and 50
  - `#number(0,1,2)` - Number between 0 and 1 with 2 decimals

- **`#uuid`** - Random UUID string

- **`#name`** - Random full name (e.g., "John Smith")

- **`#resource`** - Resource name with random suffix (e.g., "resource-A3k9")
  - `#resource(server)` - Custom prefix (e.g., "server-X7m2")

- **`#instance`** - Server/service instance names (e.g., "prod-api", "staging-db-2")

- **`#ip`** - Random IP address (e.g., "192.168.1.45")

- **`#hostname`** - Random hostname (e.g., "api.example.com", "db-primary.internal")

### Frames

- **`#size`** - Must contain child text layers named `#value` and `#unit`
  - `#size(2,64)` - Random size between 2-64 GiB
  - `#size(cpu)` - Random vCPU count (1-16)
  - `#size(memory)` - Random memory in GiB (1-32)

### Instance Layers

- **`#state`** - Swap component variant based on state
  - `#state(active, inactive, loading)` - Random state from list
  - `#state(running[0.7], stopped[0.2], error[0.1])` - Weighted probability

## Examples

```
Text Layer: "User: #name" → "User: Sarah Johnson"
Text Layer: "#date(MMM DD)" → "Jan 15"
Frame: "#size(cpu)" with "#value" and "#unit" children → "8" + "vCPU"
Instance: "#state(success, warning, error)" → swaps to "warning" variant
```
