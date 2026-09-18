import java.util.*;

/**
 * Graph.java — the city road network.
 *   Vertices = junctions, Edges = roads, Weight = travel minutes.
 * Stored as an ADJACENCY LIST (HashMap<String, List<Edge>>) because each
 * junction touches only a few roads, so a matrix would waste memory.
 *
 * Algorithms: BFS (fewest-junction route + connectivity), Dijkstra (fastest route).
 */
public class Graph {

    public static class Edge {
        public final String to;
        public final String roadName;
        public final int minutes;

        Edge(String to, String roadName, int minutes) {
            this.to = to;
            this.roadName = roadName;
            this.minutes = minutes;
        }
    }

    private final Map<String, List<Edge>> adjacency = new HashMap<>();

    public void addRoad(Road road) {
        addEdge(road.getStartJunction(), road.getEndJunction(), road.getRoadName(), road.getTravelMinutes());
        addEdge(road.getEndJunction(), road.getStartJunction(), road.getRoadName(), road.getTravelMinutes());
    }

    private void addEdge(String from, String to, String roadName, int minutes) {
        adjacency.computeIfAbsent(from, k -> new ArrayList<>()).add(new Edge(to, roadName, minutes));
    }

    public Set<String> vertices() {
        return adjacency.keySet();
    }

    public List<Edge> neighbours(String junction) {
        return adjacency.getOrDefault(junction, new ArrayList<>());
    }

    /** BFS — shortest route in number of junctions. Uses a QUEUE (FIFO). */
    public List<String> bfsRoute(String from, String to) {
        if (!adjacency.containsKey(from) || !adjacency.containsKey(to)) return Collections.emptyList();

        Queue<String> queue = new LinkedList<>();
        Map<String, String> parent = new HashMap<>();
        Set<String> visited = new HashSet<>();

        queue.add(from);
        visited.add(from);

        while (!queue.isEmpty()) {
            String node = queue.poll();
            if (node.equals(to)) break;
            for (Edge e : neighbours(node)) {
                if (visited.add(e.to)) {
                    parent.put(e.to, node);
                    queue.add(e.to);
                }
            }
        }

        if (!visited.contains(to)) return Collections.emptyList();

        LinkedList<String> path = new LinkedList<>();
        String cur = to;
        path.addFirst(cur);
        while (!cur.equals(from)) {
            cur = parent.get(cur);
            path.addFirst(cur);
        }
        return path;
    }

    /** BFS reachability — which junctions can be reached at all. */
    public Set<String> reachable(String from) {
        Set<String> seen = new LinkedHashSet<>();
        Queue<String> queue = new LinkedList<>();
        queue.add(from);
        seen.add(from);
        while (!queue.isEmpty()) {
            String node = queue.poll();
            for (Edge e : neighbours(node)) {
                if (seen.add(e.to)) queue.add(e.to);
            }
        }
        seen.remove(from);
        return seen;
    }

    /** Dijkstra — fastest route by travel minutes (weighted shortest path). */
    public int fastestMinutes(String from, String to) {
        Map<String, Integer> dist = new HashMap<>();
        for (String v : adjacency.keySet()) dist.put(v, Integer.MAX_VALUE);
        if (!dist.containsKey(from) || !dist.containsKey(to)) return -1;
        dist.put(from, 0);

        PriorityQueue<String> pq = new PriorityQueue<>(Comparator.comparingInt(dist::get));
        pq.add(from);

        while (!pq.isEmpty()) {
            String node = pq.poll();
            if (node.equals(to)) return dist.get(node);
            for (Edge e : neighbours(node)) {
                int next = dist.get(node) + e.minutes;
                if (next < dist.get(e.to)) {
                    dist.put(e.to, next);
                    pq.add(e.to);
                }
            }
        }
        return dist.get(to) == Integer.MAX_VALUE ? -1 : dist.get(to);
    }

    public void print() {
        List<String> sorted = new ArrayList<>(adjacency.keySet());
        Collections.sort(sorted);
        for (String v : sorted) {
            StringBuilder sb = new StringBuilder(v + " -> ");
            for (Edge e : neighbours(v)) {
                sb.append(e.to).append("(").append(e.minutes).append("m via ").append(e.roadName).append(") ");
            }
            System.out.println(sb);
        }
    }
}
