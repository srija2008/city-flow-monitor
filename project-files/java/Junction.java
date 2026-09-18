import java.util.ArrayList;
import java.util.List;

/**
 * Junction.java — a vertex of the city graph. Keeps the list of roads that
 * touch it (adjacency list entry).
 */
public class Junction {
    private final String name;
    private final List<Road> connectedRoads = new ArrayList<>();

    public Junction(String name) {
        this.name = name;
    }

    public String getName() { return name; }

    public List<Road> getConnectedRoads() { return connectedRoads; }

    public void connect(Road road) {
        connectedRoads.add(road);
    }

    public int degree() { return connectedRoads.size(); }

    @Override
    public String toString() {
        return name + " (roads: " + connectedRoads.size() + ")";
    }
}
