import minimist from "minimist";
import axios from "axios";

const { url } = minimist(process.argv.slice(2));
const response = await axios.get(url);
console.log(response.status);
