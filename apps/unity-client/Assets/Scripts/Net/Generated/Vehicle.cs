// 
// THIS FILE HAS BEEN GENERATED AUTOMATICALLY
// DO NOT CHANGE IT MANUALLY UNLESS YOU KNOW WHAT YOU'RE DOING
// 
// GENERATED USING @colyseus/schema 5.0.52
// 

namespace ProjectLife.Net {
	public partial class Vehicle : global::Colyseus.Schema.Schema {
#if UNITY_5_3_OR_NEWER
		[global::UnityEngine.Scripting.Preserve]
#endif
		public Vehicle() { }

		[global::Colyseus.Schema.Type(0, "string")]
		public string id = default(string);

		[global::Colyseus.Schema.Type(1, "string")]
		public string model = default(string);

		[global::Colyseus.Schema.Type(2, "string")]
		public string owner = default(string);

		[global::Colyseus.Schema.Type(3, "string")]
		public string label = default(string);

		[global::Colyseus.Schema.Type(4, "string")]
		public string driver = default(string);

		[global::Colyseus.Schema.Type(5, "string")]
		public string zone = default(string);

		[global::Colyseus.Schema.Type(6, "number")]
		public double x = default(double);

		[global::Colyseus.Schema.Type(7, "number")]
		public double z = default(double);

		[global::Colyseus.Schema.Type(8, "number")]
		public double h = default(double);

		[global::Colyseus.Schema.Type(9, "number")]
		public double v = default(double);

		[global::Colyseus.Schema.Type(10, "number")]
		public double fuel = default(double);

		[global::Colyseus.Schema.Type(11, "number")]
		public double service = default(double);

		[global::Colyseus.Schema.Type(12, "boolean")]
		public bool open = default(bool);

		[global::Colyseus.Schema.Type(13, "string")]
		public string riders = default(string);
	}
}
