// Small, reproducible browser experiment. Each neuron stores its bias last.
const examples = [[0,0,0],[0,1,1],[1,0,1],[1,1,0]];
const hidden = [[.3,-.7,.1],[-.2,.8,-.4],[.8,.5,-.2]];
const output = [.4,-.6,.8,.1];
const sigmoid = z => 1 / (1 + Math.exp(-z));
const activate = (w, x) => sigmoid(x.reduce((z,v,i) => z + v*w[i], w.at(-1)));
function adjust(w, inputs, delta) {
  inputs.forEach((v,i) => w[i] += v * delta);
  w[w.length-1] += delta;
}
function step([a,b,target], train) {
  const h = hidden.map(w => activate(w,[a,b]));
  const y = activate(output,h);
  if (train) {
    const delta = (target-y)*y*(1-y);
    hidden.forEach((w,i) => adjust(w,[a,b],delta*output[i]*h[i]*(1-h[i])));
    adjust(output,h,delta);
  }
  return y;
}
const demo = document.querySelector('#xor');
const cells = demo.querySelectorAll('output');
const button = demo.querySelector('button');
function render() {
  examples.forEach((x,i) => cells[i].textContent = step(x,false).toFixed(3));
}
button.onclick = () => {
  if (button.dataset.done) {
    hidden.splice(0,3,...initial.hidden.map(w => w.slice()));
    output.splice(0,4,...initial.output);
    delete button.dataset.done;
    button.textContent = button.dataset.train;
  } else {
    for (let i=0; i<5000; i++) examples.forEach(x => step(x,true));
    button.dataset.done = 'true';
    button.textContent = button.dataset.reset;
  }
  render();
};
const initial = {hidden:hidden.map(w => w.slice()),output:output.slice()};
render();
demo.hidden = false;
